"""Commercial-SLA ElevenLabs TTS provider with character-to-word timestamp alignment."""

from __future__ import annotations

import base64
import binascii
import json
import logging
import os
import urllib.error
import urllib.request
from typing import Any

from .base import (
    TARGET_SAMPLE_RATE,
    BeatSynthesisResult,
    ProviderConfigError,
    ProviderMetadata,
    TtsProvider,
    TtsProviderError,
    WordTiming,
    decode_audio_bytes_to_mono_48k,
    estimate_proportional_words,
    highpass_vo,
    normalize_peak,
    shift_and_clamp_words,
    trim_silence_with_offset,
    validate_speed,
)

LOGGER = logging.getLogger(__name__)

_API_BASE = "https://api.elevenlabs.io/v1/text-to-speech"


def _alignment_to_words(alignment: dict[str, Any] | None) -> tuple[WordTiming, ...]:
    """Group ElevenLabs per-character timestamp arrays into WordTiming tuples."""
    if not isinstance(alignment, dict):
        return ()

    chars = alignment.get("characters")
    starts = alignment.get("character_start_times_seconds")
    ends = alignment.get("character_end_times_seconds")
    if not (isinstance(chars, list) and isinstance(starts, list) and isinstance(ends, list)):
        return ()

    count = min(len(chars), len(starts), len(ends))
    if count == 0:
        return ()

    words: list[WordTiming] = []
    current_chars: list[str] = []
    word_start_sec: float | None = None
    word_end_sec: float | None = None
    prev_end_ms = 0

    def _flush() -> None:
        nonlocal prev_end_ms, current_chars, word_start_sec, word_end_sec
        if not current_chars or word_start_sec is None or word_end_sec is None:
            current_chars = []
            word_start_sec = None
            word_end_sec = None
            return
        word_text = "".join(current_chars).strip()
        if word_text:
            start_ms = max(prev_end_ms, int(round(word_start_sec * 1000.0)))
            end_ms = max(start_ms + 40, int(round(word_end_sec * 1000.0)))
            words.append(WordTiming(word=word_text, start_ms=start_ms, end_ms=end_ms, confidence=None))
            prev_end_ms = end_ms
        current_chars = []
        word_start_sec = None
        word_end_sec = None

    for idx in range(count):
        ch = str(chars[idx])
        ch_start = float(starts[idx])
        ch_end = float(ends[idx])
        if ch.isspace():
            _flush()
            continue
        if word_start_sec is None:
            word_start_sec = ch_start
        word_end_sec = max(ch_start, ch_end)
        current_chars.append(ch)

    _flush()
    return tuple(words)


class ElevenLabsTtsProvider(TtsProvider):
    """ElevenLabs REST API provider using /with-timestamps for word alignment."""

    metadata = ProviderMetadata(
        id="elevenlabs",
        label="ElevenLabs Speech API (Cloud SLA)",
        execution_mode="cloud_api_sla",
        supports_indonesian=True,
        native_word_timestamps=True,
        license_note="Commercial cloud API (requires ELEVENLABS_API_KEY env var).",
        default_voice="JBFqnCBsd6RMkjVDRZzb",
    )

    def synthesize_beat(
        self,
        text: str,
        voice: str,
        lang: str,
        speed: float,
    ) -> BeatSynthesisResult:
        del lang
        clean_text = text.strip()
        if not clean_text:
            raise ProviderConfigError("Beat text cannot be empty.")

        api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
        if not api_key:
            raise ProviderConfigError(
                "ELEVENLABS_API_KEY environment variable is not set. "
                "Export ELEVENLABS_API_KEY before using --provider elevenlabs."
            )

        norm_speed = validate_speed(speed)
        effective_voice = voice.strip() or self.metadata.default_voice
        url = f"{_API_BASE}/{effective_voice}/with-timestamps"

        voice_settings: dict[str, Any] = {
            "stability": 0.5,
            "similarity_boost": 0.75,
        }
        if abs(norm_speed - 1.0) > 1e-3:
            voice_settings["speed"] = max(0.7, min(1.2, norm_speed))

        payload = {
            "text": clean_text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": voice_settings,
        }
        body = json.dumps(payload).encode("utf-8")

        request = urllib.request.Request(
            url,
            data=body,
            method="POST",
            headers={
                "xi-api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
        )

        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                raw_json = response.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:300]
            LOGGER.error("ElevenLabs HTTP %s: %s", exc.code, detail)
            raise TtsProviderError(f"ElevenLabs API returned HTTP {exc.code}: {detail}") from exc
        except urllib.error.URLError as exc:
            LOGGER.error("ElevenLabs network failure: %s", exc.reason)
            raise TtsProviderError(f"ElevenLabs API connection failed: {exc.reason}") from exc

        try:
            data = json.loads(raw_json)
            audio_b64 = data["audio_base64"]
            audio_bytes = base64.b64decode(audio_b64)
        except (json.JSONDecodeError, KeyError, TypeError, binascii.Error) as exc:
            LOGGER.error("Invalid ElevenLabs response payload: %s", exc)
            raise TtsProviderError(f"Invalid ElevenLabs API response payload: {exc}") from exc

        mono_48k = decode_audio_bytes_to_mono_48k(audio_bytes, input_ext="mp3")
        trimmed, trimmed_leading_ms = trim_silence_with_offset(mono_48k, TARGET_SAMPLE_RATE)
        cleaned = normalize_peak(highpass_vo(trimmed, TARGET_SAMPLE_RATE), target_dbfs=-3.0)

        duration_sec = len(cleaned) / float(TARGET_SAMPLE_RATE)
        duration_ms = max(40, int(round(duration_sec * 1000.0)))

        alignment = data.get("normalized_alignment") or data.get("alignment")
        raw_words = _alignment_to_words(alignment)
        if raw_words:
            words = shift_and_clamp_words(raw_words, trimmed_leading_ms, duration_ms)
            timing_source = "char_alignment" if words else "proportional_fallback"
        else:
            words = ()
            timing_source = "proportional_fallback"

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
