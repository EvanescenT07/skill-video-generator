"""Base contracts, narrow exceptions, caption builders, and shared audio helpers for TTS providers."""

from __future__ import annotations

import logging
import math
import re
import subprocess
import tempfile
from abc import ABC, abstractmethod
from dataclasses import dataclass
from math import gcd
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

LOGGER = logging.getLogger(__name__)

TARGET_SAMPLE_RATE = 48000
TARGET_CHANNELS = 2
TARGET_MP3_BITRATE = "192k"
MIN_CAPTION_DURATION_MS = 40
SILENCE_THRESHOLD_DB = -42.0


class TtsProviderError(RuntimeError):
    """Base error raised by voiceover TTS providers."""


class MissingDependencyError(TtsProviderError):
    """Raised when an optional provider Python package or system binary is missing."""


class MissingModelError(TtsProviderError):
    """Raised when local offline model weights are missing."""


class ProviderConfigError(TtsProviderError):
    """Raised when provider configuration, language, or runtime environment is invalid."""


@dataclass(frozen=True)
class ScriptBeat:
    """Single narration beat with optional pause and SFX cue metadata."""

    id: str
    text: str
    label: str = ""
    pause_after_sec: float = 0.35
    primary_sfx: str | None = None
    secondary_sfx: str | None = None
    action_ratio: float = 0.25
    secondary_ratio: float = 0.78


@dataclass(frozen=True)
class WordTiming:
    """Word-level timestamp interval in milliseconds relative to beat VO start."""

    word: str
    start_ms: int
    end_ms: int
    confidence: float | None = None


@dataclass(frozen=True)
class BeatSynthesisResult:
    """Normalized mono audio and word timings returned by a TTS provider."""

    samples: np.ndarray
    sample_rate: int
    duration_sec: float
    words: tuple[WordTiming, ...]
    timing_source: str


@dataclass(frozen=True)
class ProviderMetadata:
    """Descriptive capabilities and licensing metadata for a TTS provider."""

    id: str
    label: str
    execution_mode: str
    supports_indonesian: bool
    native_word_timestamps: bool
    license_note: str
    default_voice: str


class TtsProvider(ABC):
    """Abstract base class implemented by all voiceover TTS providers."""

    metadata: ProviderMetadata

    @abstractmethod
    def synthesize_beat(
        self,
        text: str,
        voice: str,
        lang: str,
        speed: float,
    ) -> BeatSynthesisResult:
        """Synthesize a single beat into 48kHz mono PCM and word timings."""


def validate_speed(speed: float) -> float:
    """Validate speaking rate multiplier within a safe synthesis range."""
    if not math.isfinite(speed) or speed < 0.5 or speed > 2.0:
        raise ProviderConfigError(f"Speaking speed must be between 0.5 and 2.0, got {speed!r}.")
    return float(speed)


def estimate_proportional_words(text: str, duration_sec: float) -> tuple[WordTiming, ...]:
    """Allocate monotonic word timings proportionally by character and punctuation weight."""
    raw_words = [token.strip() for token in text.split() if token.strip()]
    if not raw_words:
        return ()

    total_ms = max(len(raw_words) * MIN_CAPTION_DURATION_MS, int(round(max(0.04, duration_sec) * 1000.0)))
    weights: list[float] = []
    for word in raw_words:
        core_len = len(re.sub(r"[^\w]", "", word))
        punct_bonus = 1.5 if word[-1] in ",.;:!?" else 0.0
        weights.append(float(max(1, core_len)) + punct_bonus)

    weight_sum = sum(weights)
    timings: list[WordTiming] = []
    cursor_weight = 0.0
    prev_end_ms = 0

    for idx, (word, weight) in enumerate(zip(raw_words, weights)):
        remaining_words = len(raw_words) - idx - 1
        start_ms = max(prev_end_ms, int(round((cursor_weight / weight_sum) * total_ms)))
        cursor_weight += weight
        if idx == len(raw_words) - 1:
            end_ms = max(start_ms + MIN_CAPTION_DURATION_MS, total_ms)
        else:
            ideal_end = int(round((cursor_weight / weight_sum) * total_ms))
            max_end = max(start_ms + MIN_CAPTION_DURATION_MS, total_ms - remaining_words * MIN_CAPTION_DURATION_MS)
            end_ms = min(max_end, max(start_ms + MIN_CAPTION_DURATION_MS, ideal_end))
        timings.append(WordTiming(word=word, start_ms=start_ms, end_ms=end_ms, confidence=None))
        prev_end_ms = end_ms

    return tuple(timings)


def shift_and_clamp_words(
    words: tuple[WordTiming, ...] | list[WordTiming],
    offset_shift_ms: int,
    max_duration_ms: int,
) -> tuple[WordTiming, ...]:
    """Shift word timings after leading-silence trim while preserving monotonic non-overlap."""
    shifted: list[WordTiming] = []
    prev_end_ms = 0
    upper_bound_ms = max(MIN_CAPTION_DURATION_MS, max_duration_ms)

    for word in words:
        clean = word.word.strip()
        if not clean:
            continue
        start_ms = max(0, prev_end_ms, word.start_ms - offset_shift_ms)
        if start_ms > upper_bound_ms - MIN_CAPTION_DURATION_MS:
            start_ms = max(prev_end_ms, upper_bound_ms - MIN_CAPTION_DURATION_MS)
        end_ms = max(start_ms + MIN_CAPTION_DURATION_MS, word.end_ms - offset_shift_ms)
        shifted.append(
            WordTiming(
                word=clean,
                start_ms=start_ms,
                end_ms=end_ms,
                confidence=word.confidence,
            )
        )
        prev_end_ms = end_ms

    return tuple(shifted)


def build_remotion_captions(
    beat_timings: list[tuple[ScriptBeat, int, tuple[WordTiming, ...]]],
) -> list[dict[str, Any]]:
    """Build `@remotion/captions`-compliant tokens with leading-space page-split markers.

    Each tuple in `beat_timings` holds `(beat, beat_offset_ms, words)` where `beat_offset_ms`
    is the beat's voiceover start timestamp in milliseconds.
    """
    captions: list[dict[str, Any]] = []
    prev_end_ms = 0

    for _beat, beat_offset_ms, words in beat_timings:
        beat_start_index = len(captions)
        for word in words:
            clean_word = word.word.strip()
            if not clean_word:
                continue

            # @remotion/captions createTikTokStyleCaptions() only starts new pages on tokens
            # that begin with a single space, while the very first token has no leading space.
            token_text = clean_word if len(captions) == 0 else f" {clean_word}"
            raw_start = max(0, beat_offset_ms + word.start_ms)
            raw_end = max(raw_start + MIN_CAPTION_DURATION_MS, beat_offset_ms + word.end_ms)

            start_ms = max(raw_start, prev_end_ms)
            end_ms = max(start_ms + MIN_CAPTION_DURATION_MS, raw_end)
            timestamp_ms = (start_ms + end_ms) // 2

            captions.append(
                {
                    "text": token_text,
                    "startMs": int(start_ms),
                    "endMs": int(end_ms),
                    "timestampMs": int(timestamp_ms),
                    "confidence": word.confidence,
                }
            )
            prev_end_ms = end_ms

        if len(captions) > beat_start_index:
            captions[-1]["pageBreakAfter"] = True

    return captions


def resample_mono(samples: np.ndarray, src_rate: int, dst_rate: int = TARGET_SAMPLE_RATE) -> np.ndarray:
    """Resample 1-D float audio between sample rates with polyphase filtering."""
    mono = np.asarray(samples, dtype=np.float64).reshape(-1)
    if len(mono) == 0 or src_rate == dst_rate:
        return mono
    divisor = gcd(int(src_rate), int(dst_rate))
    up = int(dst_rate) // divisor
    down = int(src_rate) // divisor
    return resample_poly(mono, up, down).astype(np.float64)


def trim_silence_with_offset(
    samples: np.ndarray,
    sample_rate: int,
    threshold_db: float = SILENCE_THRESHOLD_DB,
) -> tuple[np.ndarray, int]:
    """Trim leading and trailing silence below threshold_db and return trimmed leading ms."""
    mono = np.asarray(samples, dtype=np.float64).reshape(-1)
    if len(mono) == 0:
        return mono, 0

    threshold = 10.0 ** (threshold_db / 20.0)
    win = max(1, int(0.015 * sample_rate))
    kernel = np.ones(win, dtype=np.float64) / float(win)
    env = np.sqrt(np.convolve(mono ** 2, kernel, mode="same"))
    active = np.flatnonzero(env > threshold)
    if len(active) == 0:
        return mono, 0

    pad_pre = int(0.020 * sample_rate)
    pad_post = int(0.040 * sample_rate)
    start_idx = max(0, int(active[0]) - pad_pre)
    end_idx = min(len(mono), int(active[-1]) + pad_post)
    trimmed = mono[start_idx:end_idx].copy()

    fade_in = min(int(0.010 * sample_rate), len(trimmed) // 4)
    fade_out = min(int(0.018 * sample_rate), len(trimmed) // 4)
    if fade_in > 0:
        trimmed[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    if fade_out > 0:
        trimmed[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

    trimmed_leading_ms = int(round((start_idx / float(sample_rate)) * 1000.0))
    return trimmed, trimmed_leading_ms


def highpass_vo(samples: np.ndarray, sample_rate: int = TARGET_SAMPLE_RATE, cutoff_hz: float = 80.0) -> np.ndarray:
    """Remove sub-vocal rumble below 80 Hz from speech audio."""
    mono = np.asarray(samples, dtype=np.float64).reshape(-1)
    if len(mono) <= 32:
        return mono
    sos = butter(4, cutoff_hz, btype="highpass", fs=sample_rate, output="sos")
    return sosfiltfilt(sos, mono)


def normalize_peak(samples: np.ndarray, target_dbfs: float = -3.0) -> np.ndarray:
    """Scale signal peak to target_dbfs when non-silent."""
    arr = np.asarray(samples, dtype=np.float64)
    peak = float(np.max(np.abs(arr))) if arr.size > 0 else 0.0
    if peak <= 1e-7:
        return arr
    target_linear = 10.0 ** (target_dbfs / 20.0)
    return arr * (target_linear / peak)


def decode_audio_bytes_to_mono_48k(audio_bytes: bytes, input_ext: str = "mp3") -> np.ndarray:
    """Decode encoded audio bytes via ffmpeg into 48kHz mono float64 PCM."""
    if not audio_bytes:
        raise TtsProviderError("TTS provider returned empty audio payload.")

    suffix = input_ext if input_ext.startswith(".") else f".{input_ext}"
    with tempfile.TemporaryDirectory(prefix="vo_dec_") as tmp_dir:
        tmp_path = Path(tmp_dir)
        src_path = tmp_path / f"input{suffix}"
        wav_path = tmp_path / "decoded.wav"
        src_path.write_bytes(audio_bytes)

        cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(src_path),
            "-vn",
            "-ar",
            str(TARGET_SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_f32le",
            str(wav_path),
        ]
        try:
            subprocess.run(cmd, check=True, capture_output=True, text=True)
        except FileNotFoundError as exc:
            raise MissingDependencyError(
                "Required binary 'ffmpeg' was not found on PATH."
            ) from exc
        except subprocess.CalledProcessError as exc:
            detail = (exc.stderr or "").strip() or f"exit code {exc.returncode}"
            LOGGER.error("ffmpeg decode failed: %s", detail)
            raise TtsProviderError(f"ffmpeg failed decoding TTS audio: {detail}") from exc

        samples, sr = sf.read(str(wav_path), dtype="float64")
        if sr != TARGET_SAMPLE_RATE:
            samples = resample_mono(samples, sr, TARGET_SAMPLE_RATE)
        if samples.ndim > 1:
            samples = np.mean(samples, axis=1)
        return np.asarray(samples, dtype=np.float64).reshape(-1)


def encode_stereo_mp3(
    stereo_samples: np.ndarray,
    out_mp3: Path,
    sample_rate: int = TARGET_SAMPLE_RATE,
    bitrate: str = TARGET_MP3_BITRATE,
) -> None:
    """Encode stereo float PCM samples to MP3 via ffmpeg."""
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="vo_enc_") as tmp_dir:
        wav_path = Path(tmp_dir) / "master.wav"
        sf.write(str(wav_path), stereo_samples, sample_rate, subtype="PCM_24")

        cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(wav_path),
            "-vn",
            "-ar",
            str(sample_rate),
            "-ac",
            str(TARGET_CHANNELS),
            "-c:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            str(out_mp3),
        ]
        try:
            subprocess.run(cmd, check=True, capture_output=True, text=True)
        except FileNotFoundError as exc:
            raise MissingDependencyError(
                "Required binary 'ffmpeg' was not found on PATH."
            ) from exc
        except subprocess.CalledProcessError as exc:
            detail = (exc.stderr or "").strip() or f"exit code {exc.returncode}"
            LOGGER.error("ffmpeg MP3 encode failed: %s", detail)
            raise TtsProviderError(f"ffmpeg failed encoding MP3: {detail}") from exc
