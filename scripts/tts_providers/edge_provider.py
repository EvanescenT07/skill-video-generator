"""Free online Microsoft Edge TTS provider supporting Indonesian and WordBoundary events."""

from __future__ import annotations

import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor

from .base import (
    TARGET_SAMPLE_RATE,
    BeatSynthesisResult,
    MissingDependencyError,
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


def _format_edge_rate(speed: float) -> str:
    pct = int(round((speed - 1.0) * 100.0))
    return f"{pct:+d}%"


async def _stream_edge_tts(
    text: str,
    voice: str,
    rate_str: str,
) -> tuple[bytes, list[WordTiming]]:
    try:
        import edge_tts
        from edge_tts.exceptions import EdgeTTSException
    except ImportError as exc:
        raise MissingDependencyError(
            "Package 'edge-tts' is not installed. Install with: pip install -r scripts/requirements-vo.txt"
        ) from exc

    try:
        import aiohttp
        network_errors: tuple[type[BaseException], ...] = (
            EdgeTTSException,
            aiohttp.ClientError,
            asyncio.TimeoutError,
            OSError,
        )
    except ImportError:
        network_errors = (EdgeTTSException, asyncio.TimeoutError, OSError)

    communicate = edge_tts.Communicate(
        text=text,
        voice=voice,
        rate=rate_str,
        boundary="WordBoundary",
    )

    audio_chunks: list[bytes] = []
    word_timings: list[WordTiming] = []

    try:
        async for chunk in communicate.stream():
            chunk_type = chunk.get("type")
            if chunk_type == "audio":
                data = chunk.get("data")
                if isinstance(data, (bytes, bytearray)):
                    audio_chunks.append(bytes(data))
            elif chunk_type == "WordBoundary":
                word_text = str(chunk.get("text", "")).strip()
                if not word_text:
                    continue
                offset_ticks = int(chunk.get("offset", 0))
                duration_ticks = int(chunk.get("duration", 0))
                start_ms = max(0, offset_ticks // 10_000)
                dur_ms = max(40, duration_ticks // 10_000)
                word_timings.append(
                    WordTiming(
                        word=word_text,
                        start_ms=start_ms,
                        end_ms=start_ms + dur_ms,
                        confidence=None,
                    )
                )
    except network_errors as exc:
        LOGGER.error("edge-tts stream failed for voice=%s: %s", voice, exc)
        raise TtsProviderError(f"edge-tts failed synthesizing audio: {exc}") from exc

    return b"".join(audio_chunks), word_timings


def _run_coro_sync(coro: object) -> tuple[bytes, list[WordTiming]]:
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)  # type: ignore[arg-type]

    with ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(asyncio.run, coro).result()  # type: ignore[arg-type]


class EdgeTtsProvider(TtsProvider):
    """Unofficial free Microsoft Edge ReadAloud provider with WordBoundary timestamps."""

    metadata = ProviderMetadata(
        id="edge",
        label="Microsoft Edge TTS (Free Online Unofficial)",
        execution_mode="online_free_unofficial",
        supports_indonesian=True,
        native_word_timestamps=True,
        license_note="Unofficial MS Edge ReadAloud API (no commercial SLA; token rotation risk).",
        default_voice="id-ID-ArdiNeural",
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

        norm_speed = validate_speed(speed)
        effective_voice = voice.strip() or self.metadata.default_voice
        rate_str = _format_edge_rate(norm_speed)

        audio_bytes, raw_words = _run_coro_sync(_stream_edge_tts(clean_text, effective_voice, rate_str))
        mono_48k = decode_audio_bytes_to_mono_48k(audio_bytes, input_ext="mp3")
        trimmed, trimmed_leading_ms = trim_silence_with_offset(mono_48k, TARGET_SAMPLE_RATE)
        cleaned = normalize_peak(highpass_vo(trimmed, TARGET_SAMPLE_RATE), target_dbfs=-3.0)

        duration_sec = len(cleaned) / float(TARGET_SAMPLE_RATE)
        duration_ms = max(40, int(round(duration_sec * 1000.0)))

        if raw_words:
            words = shift_and_clamp_words(raw_words, trimmed_leading_ms, duration_ms)
            timing_source = "native_word" if words else "proportional_fallback"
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
