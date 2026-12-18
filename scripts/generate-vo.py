#!/usr/bin/env python3
"""Generate normalized 48kHz stereo voiceover MP3, @remotion/captions JSON, and scene timeline JSON."""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np

from tts_providers import get_provider, list_providers
from tts_providers.base import (
    TARGET_SAMPLE_RATE,
    BeatSynthesisResult,
    ProviderConfigError,
    ScriptBeat,
    TtsProviderError,
    build_remotion_captions,
    encode_stereo_mp3,
    estimate_proportional_words,
    normalize_peak,
    validate_speed,
)

LOGGER = logging.getLogger("generate-vo")

REPO_ROOT = Path(__file__).resolve().parent.parent
LEAD_IN_SEC = 0.25
DEFAULT_TAIL_MIN_SEC = 0.35
DRY_RUN_CHARS_PER_SEC = 14.0


def _parse_bool_or_none_str(raw: Any) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip()
    return text or None


def load_script_beats(script_path: Path, default_gap_sec: float) -> list[ScriptBeat]:
    """Load and validate beat specs from a JSON list or `{\"beats\": [...]}` object."""
    if not script_path.is_file():
        raise FileNotFoundError(f"Script JSON not found: {script_path}")

    with script_path.open("r", encoding="utf-8") as handle:
        raw_payload = json.load(handle)

    if isinstance(raw_payload, list):
        raw_beats = raw_payload
    elif isinstance(raw_payload, dict) and isinstance(raw_payload.get("beats"), list):
        raw_beats = raw_payload["beats"]
    else:
        raise ValueError("Script JSON must be a list of beats or an object containing a 'beats' array.")

    if not raw_beats:
        raise ValueError("Script JSON contains zero beats.")

    beats: list[ScriptBeat] = []
    seen_ids: set[str] = set()
    for idx, entry in enumerate(raw_beats):
        if not isinstance(entry, dict):
            raise ValueError(f"Beat at index {idx} must be a JSON object.")

        beat_id = str(entry.get("id", f"beat_{idx + 1}")).strip()
        if not beat_id:
            raise ValueError(f"Beat at index {idx} has an empty id.")
        if beat_id in seen_ids:
            raise ValueError(f"Duplicate beat id {beat_id!r} in script JSON.")
        seen_ids.add(beat_id)

        text = str(entry.get("text", "")).strip()
        if not text:
            raise ValueError(f"Beat {beat_id!r} has empty narration text.")

        label = str(entry.get("label", beat_id)).strip() or beat_id

        raw_pause = entry.get("pauseAfterSec", entry.get("pause_after_sec", default_gap_sec))
        pause_after_sec = float(raw_pause)
        if not math.isfinite(pause_after_sec) or pause_after_sec < 0.0:
            raise ValueError(f"Beat {beat_id!r} pauseAfterSec must be >= 0, got {raw_pause!r}.")

        raw_action = entry.get("actionRatio", entry.get("action_ratio", 0.25))
        action_ratio = min(1.0, max(0.0, float(raw_action)))

        raw_secondary = entry.get("secondaryRatio", entry.get("secondary_ratio", 0.78))
        secondary_ratio = min(1.0, max(action_ratio, float(raw_secondary)))

        primary_sfx = _parse_bool_or_none_str(entry.get("primarySfx", entry.get("primary_sfx")))
        secondary_sfx = _parse_bool_or_none_str(entry.get("secondarySfx", entry.get("secondary_sfx")))

        beats.append(
            ScriptBeat(
                id=beat_id,
                text=text,
                label=label,
                pause_after_sec=pause_after_sec,
                primary_sfx=primary_sfx,
                secondary_sfx=secondary_sfx,
                action_ratio=action_ratio,
                secondary_ratio=secondary_ratio,
            )
        )

    return beats


def compute_cache_hash(
    *,
    provider_id: str,
    voice: str,
    lang: str,
    speed: float,
    gap_sec: float,
    dry_run: bool,
    beats: list[ScriptBeat],
) -> str:
    """Compute a deterministic SHA-256 hash over normalized synthesis inputs."""
    canonical = {
        "schemaVersion": 1,
        "provider": provider_id,
        "voice": voice,
        "lang": lang,
        "speed": round(speed, 4),
        "gapSec": round(gap_sec, 4),
        "dryRun": dry_run,
        "beats": [
            {
                "id": b.id,
                "label": b.label,
                "text": b.text,
                "pauseAfterSec": round(b.pause_after_sec, 4),
                "primarySfx": b.primary_sfx,
                "secondarySfx": b.secondary_sfx,
                "actionRatio": round(b.action_ratio, 4),
                "secondaryRatio": round(b.secondary_ratio, 4),
            }
            for b in beats
        ],
    }
    encoded = json.dumps(canonical, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def check_cache_hit(
    *,
    cache_hash: str,
    out_audio: Path,
    out_captions: Path,
    out_timeline: Path,
) -> bool:
    """Return True when all output files exist and vo-timeline.json matches cache_hash."""
    if not (out_audio.is_file() and out_captions.is_file() and out_timeline.is_file()):
        return False
    try:
        with out_timeline.open("r", encoding="utf-8") as handle:
            existing = json.load(handle)
    except (OSError, json.JSONDecodeError):
        return False
    return isinstance(existing, dict) and existing.get("cacheHash") == cache_hash


def synthesize_dry_run_beat(text: str, speed: float, beat_index: int) -> BeatSynthesisResult:
    """Generate deterministic audible 48kHz tone pulses and proportional words for offline tests."""
    clean_text = text.strip()
    est_sec = max(0.85, len(clean_text) / (DRY_RUN_CHARS_PER_SEC * speed))
    n_samples = int(round(est_sec * TARGET_SAMPLE_RATE))
    t = np.arange(n_samples, dtype=np.float64) / float(TARGET_SAMPLE_RATE)

    base_freq = 210.0 + (beat_index % 4) * 28.0
    word_count = max(1, len(clean_text.split()))
    syllable_rate = max(2.2, word_count / est_sec * 1.4)
    pulse_env = 0.45 + 0.55 * np.maximum(0.0, np.sin(2.0 * math.pi * syllable_rate * t)) ** 0.7

    tone = (
        0.70 * np.sin(2.0 * math.pi * base_freq * t)
        + 0.22 * np.sin(2.0 * math.pi * (base_freq * 2.0) * t)
        + 0.08 * np.sin(2.0 * math.pi * (base_freq * 3.0) * t)
    )
    samples = tone * pulse_env

    fade_in = min(int(0.015 * TARGET_SAMPLE_RATE), n_samples // 4)
    fade_out = min(int(0.025 * TARGET_SAMPLE_RATE), n_samples // 4)
    if fade_in > 0:
        samples[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    if fade_out > 0:
        samples[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

    samples = normalize_peak(samples, target_dbfs=-6.0)
    duration_sec = len(samples) / float(TARGET_SAMPLE_RATE)
    words = estimate_proportional_words(clean_text, duration_sec)
    return BeatSynthesisResult(
        samples=samples,
        sample_rate=TARGET_SAMPLE_RATE,
        duration_sec=duration_sec,
        words=words,
        timing_source="dry_run",
    )


def resolve_audio_file_field(out_audio: Path) -> str:
    """Resolve Remotion staticFile-compatible path when under public/, else relative/basename."""
    resolved_out = out_audio.resolve()
    public_dir = (REPO_ROOT / "public").resolve()
    try:
        return resolved_out.relative_to(public_dir).as_posix()
    except ValueError:
        pass
    try:
        return resolved_out.relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return resolved_out.name


def print_provider_list() -> None:
    """Print registered TTS providers and capabilities to stdout."""
    for meta in list_providers():
        print(
            f"{meta.id}: {meta.label}\n"
            f"  mode={meta.execution_mode} indonesian={meta.supports_indonesian} "
            f"native_word_ts={meta.native_word_timestamps} default_voice={meta.default_voice}\n"
            f"  license: {meta.license_note}"
        )


def run_generate_vo(args: argparse.Namespace) -> int:
    """Execute voiceover synthesis, caption building, and timeline export."""
    if args.list_providers:
        print_provider_list()
        return 0

    if not args.script or not args.slug:
        raise ValueError("--script and --slug are required unless --list-providers is specified.")

    slug = args.slug.strip()
    if not slug:
        raise ValueError("--slug cannot be empty.")

    speed = validate_speed(float(args.speed))
    gap_sec = float(args.gap_sec)
    if not math.isfinite(gap_sec) or gap_sec < 0.0:
        raise ValueError(f"--gap-sec must be >= 0, got {args.gap_sec!r}.")

    provider = get_provider(
        args.provider,
        kokoro_model=Path(args.kokoro_model) if args.kokoro_model else None,
        kokoro_voices=Path(args.kokoro_voices) if args.kokoro_voices else None,
    )
    meta = provider.metadata
    effective_voice = (args.voice or "").strip() or meta.default_voice

    script_path = Path(args.script)
    beats = load_script_beats(script_path, default_gap_sec=gap_sec)

    out_audio = Path(args.out_audio) if args.out_audio else Path(f"public/audio/{slug}/vo.mp3")
    out_captions = Path(args.out_captions) if args.out_captions else Path(f"src/projects/{slug}/vo-captions.json")
    out_timeline = Path(args.out_timeline) if args.out_timeline else Path(f"src/projects/{slug}/vo-timeline.json")

    cache_hash = compute_cache_hash(
        provider_id=meta.id,
        voice=effective_voice,
        lang=args.lang,
        speed=speed,
        gap_sec=gap_sec,
        dry_run=bool(args.dry_run),
        beats=beats,
    )

    if not args.force and check_cache_hit(
        cache_hash=cache_hash,
        out_audio=out_audio,
        out_captions=out_captions,
        out_timeline=out_timeline,
    ):
        LOGGER.info("Cache hit (%s): reusing %s, %s, %s", cache_hash[:12], out_audio, out_captions, out_timeline)
        print(f"[generate-vo] Cache hit (hash={cache_hash[:12]}): skipped synthesis for slug={slug}.")
        return 0

    beat_results: list[BeatSynthesisResult] = []
    for idx, beat in enumerate(beats):
        if args.dry_run:
            result = synthesize_dry_run_beat(beat.text, speed=speed, beat_index=idx)
        else:
            result = provider.synthesize_beat(
                text=beat.text,
                voice=effective_voice,
                lang=args.lang,
                speed=speed,
            )
        beat_results.append(result)

    vo_starts: list[float] = []
    vo_ends: list[float] = []
    cursor_sec = LEAD_IN_SEC
    for beat, result in zip(beats, beat_results):
        vo_starts.append(cursor_sec)
        vo_end = cursor_sec + result.duration_sec
        vo_ends.append(vo_end)
        cursor_sec = vo_end + beat.pause_after_sec

    tail_sec = max(DEFAULT_TAIL_MIN_SEC, beats[-1].pause_after_sec)
    raw_total_sec = vo_ends[-1] + tail_sec
    total_frames_30 = max(1, int(math.ceil(raw_total_sec * 30.0)))
    duration_sec = round(total_frames_30 / 30.0, 4)
    total_frames_60 = max(1, int(round(duration_sec * 60.0)))
    total_frames_120 = max(1, int(round(duration_sec * 120.0)))

    total_samples = max(1, int(round(duration_sec * TARGET_SAMPLE_RATE)))
    vo_mono = np.zeros(total_samples, dtype=np.float64)
    for start_sec, result in zip(vo_starts, beat_results):
        s0 = int(round(start_sec * TARGET_SAMPLE_RATE))
        copy_len = min(len(result.samples), total_samples - s0)
        if copy_len > 0:
            vo_mono[s0 : s0 + copy_len] += result.samples[:copy_len]

    vo_stereo = np.stack([vo_mono, vo_mono], axis=1)
    encode_stereo_mp3(vo_stereo, out_audio, sample_rate=TARGET_SAMPLE_RATE)

    caption_inputs = [
        (beat, int(round(vo_start * 1000.0)), result.words)
        for beat, vo_start, result in zip(beats, vo_starts, beat_results)
    ]
    captions = build_remotion_captions(caption_inputs)

    timeline_beats: list[dict[str, Any]] = []
    for idx, (beat, result) in enumerate(zip(beats, beat_results)):
        vo_start = vo_starts[idx]
        vo_end = vo_ends[idx]
        vo_dur = vo_end - vo_start

        if idx == 0:
            beat_start = 0.0
        else:
            prev_vo_end = vo_ends[idx - 1]
            beat_start = prev_vo_end + 0.45 * (vo_start - prev_vo_end)

        if idx == len(beats) - 1:
            beat_end = duration_sec
        else:
            next_vo_start = vo_starts[idx + 1]
            beat_end = vo_end + 0.45 * (next_vo_start - vo_end)

        start_frame_30 = 0 if idx == 0 else timeline_beats[idx - 1]["endFrame30"]
        end_frame_30 = total_frames_30 if idx == len(beats) - 1 else max(start_frame_30 + 1, int(round(beat_end * 30.0)))
        snapped_start = round(start_frame_30 / 30.0, 4)
        snapped_end = duration_sec if idx == len(beats) - 1 else round(end_frame_30 / 30.0, 4)

        action_sec = round(vo_start + beat.action_ratio * vo_dur, 4)
        secondary_sec = round(vo_start + beat.secondary_ratio * vo_dur, 4)

        timeline_beats.append(
            {
                "id": beat.id,
                "label": beat.label,
                "text": beat.text,
                "startSec": snapped_start,
                "endSec": snapped_end,
                "durationSec": round(snapped_end - snapped_start, 4),
                "startFrame30": start_frame_30,
                "endFrame30": end_frame_30,
                "actionSec": action_sec,
                "secondarySec": secondary_sec,
                "primarySfx": beat.primary_sfx,
                "secondarySfx": beat.secondary_sfx,
                "timingSource": result.timing_source,
            }
        )

    timeline_payload: dict[str, Any] = {
        "schemaVersion": 1,
        "slug": slug,
        "provider": meta.id,
        "executionMode": meta.execution_mode,
        "voice": effective_voice,
        "lang": args.lang,
        "fps": int(args.fps),
        "durationSec": duration_sec,
        "totalFrames30": total_frames_30,
        "totalFrames60": total_frames_60,
        "totalFrames120": total_frames_120,
        "cacheHash": cache_hash,
        "audioFile": resolve_audio_file_field(out_audio),
        "beats": timeline_beats,
    }

    out_captions.parent.mkdir(parents=True, exist_ok=True)
    with out_captions.open("w", encoding="utf-8") as handle:
        json.dump(captions, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    out_timeline.parent.mkdir(parents=True, exist_ok=True)
    with out_timeline.open("w", encoding="utf-8") as handle:
        json.dump(timeline_payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    print(
        f"[generate-vo] Wrote {out_audio}, {out_captions} ({len(captions)} tokens), "
        f"and {out_timeline} (duration={duration_sec:.2f}s, provider={meta.id}, "
        f"dryRun={bool(args.dry_run)}, hash={cache_hash[:12]})"
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Generate 48kHz stereo voiceover MP3, @remotion/captions JSON, and scene timeline JSON."
    )
    parser.add_argument("--script", default=None, help="Path to script beats JSON (array or {beats: [...]}).")
    parser.add_argument("--slug", default=None, help="Project slug used for default output paths and metadata.")
    parser.add_argument(
        "--provider",
        default="kokoro",
        choices=["kokoro", "edge", "elevenlabs"],
        help="TTS provider id (default: kokoro).",
    )
    parser.add_argument("--voice", default=None, help="Optional voice identifier overriding provider default.")
    parser.add_argument("--lang", default="en-us", help="Language/accent tag (default: en-us).")
    parser.add_argument("--speed", type=float, default=1.0, help="Speaking rate multiplier 0.5..2.0 (default: 1.0).")
    parser.add_argument("--fps", type=int, choices=[30, 60, 120], default=30, help="Target composition FPS (default: 30).")
    parser.add_argument("--gap-sec", type=float, default=0.35, help="Default pause after each beat in seconds (default: 0.35).")
    parser.add_argument("--out-audio", default=None, help="Output MP3 path (default: public/audio/<slug>/vo.mp3).")
    parser.add_argument("--out-captions", default=None, help="Output captions JSON path (default: src/projects/<slug>/vo-captions.json).")
    parser.add_argument("--out-timeline", default=None, help="Output timeline JSON path (default: src/projects/<slug>/vo-timeline.json).")
    parser.add_argument("--kokoro-model", default=None, help="Optional explicit path to kokoro-v1.0.onnx.")
    parser.add_argument("--kokoro-voices", default=None, help="Optional explicit path to voices-v1.0.bin.")
    parser.add_argument("--force", action="store_true", help="Bypass deterministic cache check and re-synthesize.")
    parser.add_argument("--dry-run", action="store_true", help="Synthesize deterministic offline test tone and proportional words.")
    parser.add_argument("--list-providers", action="store_true", help="List available TTS providers and exit.")
    return parser


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        return run_generate_vo(args)
    except (ProviderConfigError, TtsProviderError) as exc:
        LOGGER.error("%s", exc)
        print(f"[generate-vo] Provider error: {exc}", file=sys.stderr)
        return 1
    except json.JSONDecodeError as exc:
        LOGGER.error("Invalid JSON at line %d, column %d: %s", exc.lineno, exc.colno, exc.msg)
        print(f"[generate-vo] Invalid JSON: {exc.msg} (line {exc.lineno})", file=sys.stderr)
        return 1
    except (FileNotFoundError, ValueError, OSError) as exc:
        LOGGER.error("%s", exc)
        print(f"[generate-vo] Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
