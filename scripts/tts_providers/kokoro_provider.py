"""Local offline Kokoro-82M ONNX provider (English/multilingual, non-Indonesian)."""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Any

import numpy as np

from .base import (
    TARGET_SAMPLE_RATE,
    BeatSynthesisResult,
    MissingDependencyError,
    MissingModelError,
    ProviderConfigError,
    ProviderMetadata,
    TtsProvider,
    WordTiming,
    estimate_proportional_words,
    highpass_vo,
    normalize_peak,
    resample_mono,
    shift_and_clamp_words,
    trim_silence_with_offset,
    validate_speed,
)

LOGGER = logging.getLogger(__name__)

_MODEL_CANDIDATES = ("kokoro-v1.0.onnx", "kokoro-v1.0.int8.onnx")
_VOICES_FILENAME = "voices-v1.0.bin"


def _resolve_cache_dir() -> Path:
    env_dir = os.environ.get("KOKORO_CACHE_DIR", "").strip()
    if env_dir:
        return Path(env_dir).expanduser()
    return Path.home() / ".cache" / "kokoro"


def _missing_model_message(cache_dir: Path, model_path: Path | None, voices_path: Path | None) -> str:
    expected_model = str(model_path) if model_path is not None else str(cache_dir / "kokoro-v1.0.onnx (or kokoro-v1.0.int8.onnx)")
    expected_voices = str(voices_path) if voices_path is not None else str(cache_dir / _VOICES_FILENAME)
    return (
        f"Kokoro ONNX model files not found (expected model: {expected_model}, voices: {expected_voices}). "
        "Download official weights ONLY from https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX "
        "and follow https://github.com/thewh1teagle/kokoro-onnx. "
        "SECURITY WARNING: NEVER download weights or use APIs from unofficial scam sites such as kokorottsai.com."
    )


def _extract_timing_fields(item: Any) -> tuple[str, float, float] | None:
    """Extract (phoneme, start_sec, end_sec) from a kokoro-onnx Timing object or mapping."""
    if isinstance(item, dict):
        phoneme = str(item.get("phoneme", item.get("text", "")))
        start = item.get("start")
        end = item.get("end")
    else:
        phoneme = str(getattr(item, "phoneme", getattr(item, "text", "")))
        start = getattr(item, "start", None)
        end = getattr(item, "end", None)
    if start is None or end is None:
        return None
    return phoneme, float(start), float(end)


def _group_phonemes_to_words(text: str, raw_timings: Any) -> tuple[WordTiming, ...]:
    """Aggregate phoneme-level kokoro-onnx timings into surface WordTiming tuples."""
    surface_words = [token.strip() for token in text.split() if token.strip()]
    if not surface_words or not raw_timings:
        return ()

    parsed: list[tuple[str, float, float]] = []
    for item in raw_timings:
        extracted = _extract_timing_fields(item)
        if extracted is not None:
            parsed.append(extracted)
    if not parsed:
        return ()

    # Try grouping by whitespace phoneme boundaries when phoneme strings retain word breaks.
    groups: list[tuple[float, float]] = []
    group_start: float | None = None
    group_end: float | None = None
    for phoneme, start_s, end_s in parsed:
        if not phoneme.strip():
            if group_start is not None and group_end is not None:
                groups.append((group_start, group_end))
                group_start = None
                group_end = None
            continue
        if group_start is None:
            group_start = start_s
        group_end = max(start_s, end_s)
    if group_start is not None and group_end is not None:
        groups.append((group_start, group_end))

    if len(groups) == len(surface_words):
        aligned: list[WordTiming] = []
        prev_end = 0
        for word, (s_sec, e_sec) in zip(surface_words, groups):
            start_ms = max(prev_end, int(round(s_sec * 1000.0)))
            end_ms = max(start_ms + 40, int(round(e_sec * 1000.0)))
            aligned.append(WordTiming(word=word, start_ms=start_ms, end_ms=end_ms, confidence=None))
            prev_end = end_ms
        return tuple(aligned)

    # Otherwise map cumulative surface character weights across observed voiced phoneme bounds.
    speech_start_ms = max(0, int(round(parsed[0][1] * 1000.0)))
    speech_end_ms = max(speech_start_ms + len(surface_words) * 40, int(round(parsed[-1][2] * 1000.0)))
    span_sec = max(0.04, (speech_end_ms - speech_start_ms) / 1000.0)
    relative = estimate_proportional_words(text, span_sec)
    return tuple(
        WordTiming(
            word=w.word,
            start_ms=speech_start_ms + w.start_ms,
            end_ms=speech_start_ms + w.end_ms,
            confidence=None,
        )
        for w in relative
    )


class KokoroTtsProvider(TtsProvider):
    """Offline Kokoro-82M ONNX provider using CPUExecutionProvider."""

    metadata = ProviderMetadata(
        id="kokoro",
        label="Kokoro-82M ONNX (Local Offline)",
        execution_mode="local_offline",
        supports_indonesian=False,
        native_word_timestamps=False,
        license_note="Kokoro-82M weights Apache-2.0; kokoro-onnx MIT; espeak-ng GPL-3.0-or-later.",
        default_voice="af_heart",
    )

    def __init__(
        self,
        model_path: Path | None = None,
        voices_path: Path | None = None,
    ) -> None:
        self._explicit_model = model_path
        self._explicit_voices = voices_path
        self._kokoro_instance: Any = None
        self._loaded_pair: tuple[Path, Path] | None = None

    @staticmethod
    def _validate_lang(lang: str) -> str:
        normalized = lang.strip().lower().replace("_", "-")
        if normalized == "id" or normalized.startswith("id-"):
            raise ProviderConfigError(
                "Kokoro-82M v1.0 does not support Indonesian (id / id-ID). "
                "Use --provider edge --voice id-ID-ArdiNeural or --provider elevenlabs instead."
            )
        return normalized or "en-us"

    @staticmethod
    def _enforce_cpu_onnx_provider() -> None:
        current = os.environ.get("ONNX_PROVIDER", "").strip()
        if "dmlexecutionprovider" in current.lower():
            raise ProviderConfigError(
                "ONNX_PROVIDER contains DmlExecutionProvider, which hits a known ONNX Runtime "
                "DirectML ConvTranspose crash with Kokoro-82M on Windows. "
                "Set ONNX_PROVIDER=CPUExecutionProvider or unset ONNX_PROVIDER."
            )
        if not current:
            os.environ["ONNX_PROVIDER"] = "CPUExecutionProvider"

    def _resolve_model_files(self) -> tuple[Path, Path]:
        cache_dir = _resolve_cache_dir()

        model_path: Path | None = self._explicit_model
        if model_path is None:
            for candidate in _MODEL_CANDIDATES:
                probe = cache_dir / candidate
                if probe.is_file():
                    model_path = probe
                    break

        voices_path: Path | None = self._explicit_voices
        if voices_path is None:
            probe_voices = cache_dir / _VOICES_FILENAME
            if probe_voices.is_file():
                voices_path = probe_voices

        if model_path is None or not model_path.is_file() or voices_path is None or not voices_path.is_file():
            raise MissingModelError(_missing_model_message(cache_dir, self._explicit_model, self._explicit_voices))

        return model_path, voices_path

    def _get_engine(self) -> Any:
        self._enforce_cpu_onnx_provider()
        try:
            from kokoro_onnx import Kokoro
        except ImportError as exc:
            raise MissingDependencyError(
                "Package 'kokoro-onnx' is not installed. Install with: pip install -r scripts/requirements-vo.txt"
            ) from exc

        model_path, voices_path = self._resolve_model_files()
        pair = (model_path, voices_path)
        if self._kokoro_instance is None or self._loaded_pair != pair:
            LOGGER.info("Loading Kokoro ONNX model from %s", model_path)
            self._kokoro_instance = Kokoro(str(model_path), str(voices_path))
            self._loaded_pair = pair
        return self._kokoro_instance

    def synthesize_beat(
        self,
        text: str,
        voice: str,
        lang: str,
        speed: float,
    ) -> BeatSynthesisResult:
        clean_text = text.strip()
        if not clean_text:
            raise ProviderConfigError("Beat text cannot be empty.")

        norm_lang = self._validate_lang(lang)
        norm_speed = validate_speed(speed)
        effective_voice = voice.strip() or self.metadata.default_voice
        engine = self._get_engine()

        raw_samples: np.ndarray
        src_rate: int
        words: tuple[WordTiming, ...] = ()
        timing_source = "proportional_fallback"

        if hasattr(engine, "create_timed"):
            try:
                timed_out = engine.create_timed(
                    clean_text,
                    voice=effective_voice,
                    speed=norm_speed,
                    lang=norm_lang,
                )
                if isinstance(timed_out, tuple) and len(timed_out) == 3:
                    raw_samples, src_rate, raw_timings = timed_out
                    words = _group_phonemes_to_words(clean_text, raw_timings)
                    if words:
                        timing_source = "phoneme_grouped"
                else:
                    raise TypeError("Unexpected return shape from kokoro.create_timed()")
            except (AttributeError, NotImplementedError, TypeError, ValueError, KeyError) as exc:
                LOGGER.warning("kokoro.create_timed() unavailable or failed (%s); falling back to create().", exc)
                raw_samples, src_rate = engine.create(
                    clean_text,
                    voice=effective_voice,
                    speed=norm_speed,
                    lang=norm_lang,
                )
        else:
            raw_samples, src_rate = engine.create(
                clean_text,
                voice=effective_voice,
                speed=norm_speed,
                lang=norm_lang,
            )

        mono_48k = resample_mono(np.asarray(raw_samples, dtype=np.float64), int(src_rate), TARGET_SAMPLE_RATE)
        trimmed, trimmed_leading_ms = trim_silence_with_offset(mono_48k, TARGET_SAMPLE_RATE)
        cleaned = normalize_peak(highpass_vo(trimmed, TARGET_SAMPLE_RATE), target_dbfs=-3.0)
        duration_sec = len(cleaned) / float(TARGET_SAMPLE_RATE)
        duration_ms = max(40, int(round(duration_sec * 1000.0)))

        if words:
            words = shift_and_clamp_words(words, trimmed_leading_ms, duration_ms)
        if not words:
            words = estimate_proportional_words(clean_text, duration_sec)
            timing_source = "proportional_fallback"

        return BeatSynthesisResult(
            samples=cleaned,
            sample_rate=TARGET_SAMPLE_RATE,
            duration_sec=duration_sec,
            words=words,
            timing_source=timing_source,
        )
