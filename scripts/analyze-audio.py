#!/usr/bin/env python3
"""Audio trimming, locked BPM beat-grid fitting, energy extraction, and phrase alignment for Remotion."""

from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

TARGET_SAMPLE_RATE = 48000
TARGET_CHANNELS = 2
TARGET_MP3_BITRATE = "192k"
HOP_LENGTH = 512
MIN_BPM = 65.0
MAX_BPM = 185.0
BASE_FPS = 30
HI_FPS = 60
ULTRA_FPS = 120
DEFAULT_OUTPUT_FPS = HI_FPS


def parse_timestamp(raw: str | int | float) -> float:
    """Parse seconds (e.g. '179.5') or clock strings ('MM:SS', 'HH:MM:SS') into seconds."""
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        value = float(raw)
        if not math.isfinite(value) or value < 0.0:
            raise ValueError(f"Timestamp must be a non-negative finite number, got {raw!r}.")
        return value

    text = str(raw).strip()
    if not text:
        raise ValueError("Timestamp cannot be empty.")

    if ":" not in text:
        try:
            value = float(text)
        except ValueError as exc:
            raise ValueError(f"Invalid timestamp {raw!r}. Use seconds or MM:SS.") from exc
        if not math.isfinite(value) or value < 0.0:
            raise ValueError(f"Timestamp must be non-negative, got {raw!r}.")
        return value

    parts = text.split(":")
    if len(parts) not in (2, 3):
        raise ValueError(f"Invalid clock timestamp {raw!r}. Expected MM:SS or HH:MM:SS.")

    try:
        numeric = [float(part) for part in parts]
    except ValueError as exc:
        raise ValueError(f"Invalid clock timestamp {raw!r}. Expected numeric segments.") from exc

    if any(not math.isfinite(part) or part < 0.0 for part in numeric):
        raise ValueError(f"Timestamp components must be non-negative, got {raw!r}.")

    if len(numeric) == 2:
        minutes, seconds = numeric
        if seconds >= 60.0:
            raise ValueError(f"Seconds must be < 60 in {raw!r}.")
        return minutes * 60.0 + seconds

    hours, minutes, seconds = numeric
    if minutes >= 60.0 or seconds >= 60.0:
        raise ValueError(f"Minutes and seconds must be < 60 in {raw!r}.")
    return hours * 3600.0 + minutes * 60.0 + seconds


def probe_audio_duration(audio_path: Path) -> float:
    """Read total audio duration in seconds via ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    result = subprocess.run(cmd, check=True, capture_output=True, text=True)
    raw_duration = result.stdout.strip()
    try:
        duration = float(raw_duration)
    except ValueError as exc:
        raise ValueError(
            f"ffprobe returned a non-numeric duration ({raw_duration!r}) for {audio_path.name}."
        ) from exc
    if not math.isfinite(duration) or duration <= 0.0:
        raise ValueError(f"Audio duration must be positive, got {duration} for {audio_path.name}.")
    return duration


def extract_audio_segment(
    input_path: Path,
    start_sec: float,
    end_sec: float | None,
    source_duration: float,
    out_mp3: Path,
    tmp_wav: Path,
    keep_wav: bool,
) -> tuple[float, float]:
    """Decode sample-accurate 48kHz stereo PCM WAV and encode 192k stereo MP3 from it."""
    if start_sec >= source_duration:
        raise ValueError(
            f"--start ({start_sec:.3f}s) must be less than source duration ({source_duration:.3f}s)."
        )

    effective_end = source_duration if end_sec is None else min(end_sec, source_duration)
    if effective_end <= start_sec:
        raise ValueError(
            f"--end ({effective_end:.3f}s) must be greater than --start ({start_sec:.3f}s)."
        )

    trim_duration = effective_end - start_sec

    # Placing -ss after -i forces sample-accurate decode seeking on VBR MP3 inputs.
    wav_cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(input_path),
        "-ss",
        f"{start_sec:.6f}",
        "-t",
        f"{trim_duration:.6f}",
        "-vn",
        "-ar",
        str(TARGET_SAMPLE_RATE),
        "-ac",
        str(TARGET_CHANNELS),
        "-c:a",
        "pcm_s16le",
        str(tmp_wav),
    ]
    subprocess.run(wav_cmd, check=True, capture_output=True, text=True)

    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    mp3_cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(tmp_wav),
        "-vn",
        "-ar",
        str(TARGET_SAMPLE_RATE),
        "-ac",
        str(TARGET_CHANNELS),
        "-c:a",
        "libmp3lame",
        "-b:a",
        TARGET_MP3_BITRATE,
        str(out_mp3),
    ]
    subprocess.run(mp3_cmd, check=True, capture_output=True, text=True)

    if keep_wav:
        wav_dest = out_mp3.with_suffix(".wav")
        shutil.copy2(tmp_wav, wav_dest)

    return start_sec, effective_end


def normalize_unit(values: Any) -> Any:
    import numpy as np

    peak = float(np.max(values)) if len(values) > 0 else 0.0
    if peak <= 1e-12:
        return np.zeros_like(values, dtype=np.float64)
    return values / peak


def bandpass_filter(signal: Any, low_hz: float, high_hz: float, sample_rate: int) -> Any:
    from scipy.signal import butter, sosfiltfilt

    nyquist = sample_rate * 0.5
    if not (0.0 < low_hz < high_hz < nyquist):
        raise ValueError(
            f"Invalid bandpass range [{low_hz}, {high_hz}] Hz for sample rate {sample_rate} Hz."
        )
    sos = butter(4, [low_hz, high_hz], btype="bandpass", fs=sample_rate, output="sos")
    if len(signal) <= 30:
        raise ValueError("Audio segment is too short for bandpass filtering.")
    return sosfiltfilt(sos, signal)


def score_beat_grid(
    envelope: Any,
    hop_sec: float,
    duration_sec: float,
    bpm: float,
    phases: Any,
) -> tuple[float, float]:
    """Evaluate a locked constant-BPM pulse train across candidate phase offsets."""
    import numpy as np

    period = 60.0 / bpm
    max_beats = max(1, int(math.ceil(duration_sec / period)))
    beat_indices = np.arange(max_beats, dtype=np.float64)[None, :]
    beat_times = phases[:, None] + beat_indices * period
    valid_mask = beat_times < duration_sec

    frame_indices = np.rint(beat_times / hop_sec).astype(np.int64)
    clipped_indices = np.clip(frame_indices, 0, len(envelope) - 1)
    sampled = envelope[clipped_indices] * valid_mask

    counts = np.maximum(1, np.sum(valid_mask, axis=1))
    scores = np.sum(sampled, axis=1) / counts
    best_idx = int(np.argmax(scores))
    return float(phases[best_idx]), float(scores[best_idx])


def fold_bpm_to_musical_range(raw_bpm: float) -> float:
    if not math.isfinite(raw_bpm) or raw_bpm <= 0.0:
        return 120.0
    bpm = raw_bpm
    while bpm < MIN_BPM:
        bpm *= 2.0
    while bpm > MAX_BPM:
        bpm *= 0.5
    return bpm


def fit_locked_beat_grid(
    bass_env_norm: Any,
    full_env_norm: Any,
    hop_sec: float,
    duration_sec: float,
    sample_rate: int,
    manual_bpm: float | None,
) -> tuple[float, float, list[dict[str, Any]]]:
    """Fit a locked BPM and phase offset against 20-180Hz bass attacks, then emit beat metadata."""
    import librosa
    import numpy as np

    # Light triangular smoothing rewards tight bass-attack alignment without snapping to noise spikes.
    kernel = np.array([0.2, 0.6, 1.0, 0.6, 0.2], dtype=np.float64)
    kernel /= np.sum(kernel)
    combined_raw = 0.75 * bass_env_norm + 0.25 * full_env_norm
    grid_env = np.convolve(combined_raw, kernel, mode="same") if len(combined_raw) >= 5 else combined_raw

    if manual_bpm is not None:
        if not (20.0 <= manual_bpm <= 300.0):
            raise ValueError(f"--bpm must be between 20 and 300, got {manual_bpm}.")
        best_bpm = round(float(manual_bpm), 2)
        period = 60.0 / best_bpm
        phases = np.linspace(0.0, period, 200, endpoint=False)
        best_t0, _ = score_beat_grid(grid_env, hop_sec, duration_sec, best_bpm, phases)
    elif float(np.max(grid_env)) <= 1e-9:
        best_bpm = 120.0
        best_t0 = 0.0
    else:
        bass_tempo_arr = librosa.feature.tempo(
            onset_envelope=bass_env_norm, sr=sample_rate, hop_length=HOP_LENGTH
        )
        full_tempo_arr = librosa.feature.tempo(
            onset_envelope=full_env_norm, sr=sample_rate, hop_length=HOP_LENGTH
        )
        seed_tempos: set[float] = set()
        for raw_val in (float(bass_tempo_arr[0]), float(full_tempo_arr[0])):
            folded = fold_bpm_to_musical_range(raw_val)
            for candidate in (folded, folded * 0.5, folded * 2.0):
                if MIN_BPM <= candidate <= MAX_BPM:
                    seed_tempos.add(round(candidate, 1))

        best_score = -1.0
        coarse_bpm = 120.0
        coarse_t0 = 0.0

        for seed in sorted(seed_tempos):
            bpm_low = max(MIN_BPM, seed - 4.0)
            bpm_high = min(MAX_BPM, seed + 4.0)
            for bpm_cand in np.arange(bpm_low, bpm_high + 0.01, 0.25):
                period = 60.0 / float(bpm_cand)
                phases = np.linspace(0.0, period, 48, endpoint=False)
                t0_cand, score = score_beat_grid(
                    grid_env, hop_sec, duration_sec, float(bpm_cand), phases
                )
                if score > best_score:
                    best_score = score
                    coarse_bpm = float(bpm_cand)
                    coarse_t0 = t0_cand

        best_bpm = coarse_bpm
        best_t0 = coarse_t0
        fine_low = max(MIN_BPM, coarse_bpm - 0.5)
        fine_high = min(MAX_BPM, coarse_bpm + 0.5)
        for bpm_cand in np.arange(fine_low, fine_high + 0.001, 0.02):
            period = 60.0 / float(bpm_cand)
            phase_window = np.mod(
                np.linspace(coarse_t0 - 0.04, coarse_t0 + 0.04, 41), period
            )
            t0_cand, score = score_beat_grid(
                grid_env, hop_sec, duration_sec, float(bpm_cand), phase_window
            )
            if score > best_score:
                best_score = score
                best_bpm = float(bpm_cand)
                best_t0 = t0_cand

        best_bpm = round(best_bpm, 2)

    beat_period = 60.0 / best_bpm
    beat_times: list[float] = []
    beat_strengths: list[float] = []
    bass_strengths: list[float] = []

    step = 0
    while True:
        beat_sec = best_t0 + step * beat_period
        if beat_sec >= duration_sec:
            break
        lo = max(0, int(math.floor((beat_sec - 0.030) / hop_sec)))
        hi = min(len(full_env_norm), int(math.ceil((beat_sec + 0.030) / hop_sec)) + 1)
        strength = float(np.max(full_env_norm[lo:hi])) if hi > lo else 0.0
        bass_str = float(np.max(bass_env_norm[lo:hi])) if hi > lo else 0.0
        beat_times.append(beat_sec)
        beat_strengths.append(strength)
        bass_strengths.append(bass_str)
        step += 1

    downbeat_phase = 0
    if len(beat_times) >= 4:
        bar_scores = [
            float(
                np.mean(
                    [
                        0.6 * bass_strengths[i] + 0.4 * beat_strengths[i]
                        for i in range(offset, len(beat_times), 4)
                    ]
                )
            )
            for offset in range(4)
        ]
        downbeat_phase = int(np.argmax(bar_scores))

    beats: list[dict[str, Any]] = []
    for idx, (beat_sec, strength) in enumerate(zip(beat_times, beat_strengths)):
        beat_in_bar = ((idx - downbeat_phase) % 4) + 1
        beats.append(
            {
                "sec": round(float(beat_sec), 4),
                "frame30": int(round(beat_sec * BASE_FPS)),
                "frame60": int(round(beat_sec * HI_FPS)),
                "strength": round(strength, 4),
                "beatInBar": beat_in_bar,
                "isDownbeat": beat_in_bar == 1,
            }
        )

    return best_bpm, round(best_t0, 4), beats


def detect_onsets(
    onset_env: Any,
    onset_env_norm: Any,
    sample_rate: int,
    duration_sec: float,
) -> list[dict[str, Any]]:
    import librosa

    onset_frames = librosa.onset.onset_detect(
        onset_envelope=onset_env,
        sr=sample_rate,
        hop_length=HOP_LENGTH,
        backtrack=False,
        pre_max=3,
        post_max=3,
        pre_avg=5,
        post_avg=5,
        delta=0.15,
        wait=8,
        units="frames",
    )
    onset_times = librosa.frames_to_time(onset_frames, sr=sample_rate, hop_length=HOP_LENGTH)

    onsets: list[dict[str, Any]] = []
    for frame_idx, sec in zip(onset_frames, onset_times):
        if sec >= duration_sec:
            continue
        clamped_idx = min(int(frame_idx), len(onset_env_norm) - 1)
        onsets.append(
            {
                "sec": round(float(sec), 4),
                "frame30": int(round(float(sec) * BASE_FPS)),
                "frame60": int(round(float(sec) * HI_FPS)),
                "strength": round(float(onset_env_norm[clamped_idx]), 4),
            }
        )
    return onsets


def compute_frame_energy(
    y: Any,
    y_bass: Any,
    y_sub: Any,
    y_voc: Any,
    sample_rate: int,
    duration_sec: float,
    onsets: list[dict[str, Any]],
    fps: int = BASE_FPS,
) -> tuple[list[dict[str, Any]], Any, int]:
    import numpy as np
    from scipy.signal import find_peaks

    n_frames = max(1, int(round(duration_sec * fps)))
    samples_per_frame = sample_rate / float(fps)

    rms_raw = np.zeros(n_frames, dtype=np.float64)
    bass_raw = np.zeros(n_frames, dtype=np.float64)
    sub_raw = np.zeros(n_frames, dtype=np.float64)
    voc_raw = np.zeros(n_frames, dtype=np.float64)

    n_samples = len(y)
    for f in range(n_frames):
        s0 = int(round(f * samples_per_frame))
        s1 = min(n_samples, max(s0 + 1, int(round((f + 1) * samples_per_frame))))
        if s0 >= n_samples:
            break
        rms_raw[f] = math.sqrt(float(np.mean(y[s0:s1] ** 2)))
        bass_raw[f] = math.sqrt(float(np.mean(y_bass[s0:s1] ** 2)))
        sub_raw[f] = math.sqrt(float(np.mean(y_sub[s0:s1] ** 2)))
        voc_raw[f] = math.sqrt(float(np.mean(y_voc[s0:s1] ** 2)))

    rms_n = normalize_unit(rms_raw)
    bass_n = normalize_unit(bass_raw)
    sub_n = normalize_unit(sub_raw)
    voc_n = normalize_unit(voc_raw)

    min_peak_distance = max(1, int(round(fps * 0.20)))
    rms_peaks, _ = find_peaks(rms_n, height=0.30, distance=min_peak_distance, prominence=0.10)
    bass_peaks, _ = find_peaks(bass_n, height=0.25, distance=min_peak_distance, prominence=0.08)
    strong_onset_frames = {
        int(round(onset["sec"] * fps))
        for onset in onsets
        if onset["strength"] >= 0.40
    }
    peak_frames = (
        {int(p) for p in rms_peaks}
        | {int(p) for p in bass_peaks}
        | {f for f in strong_onset_frames if 0 <= f < n_frames}
    )

    entries = [
        {
            "frame": f,
            "sec": round(f / float(fps), 4),
            "rms": round(float(rms_n[f]), 4),
            "bass": round(float(bass_n[f]), 4),
            "subBass": round(float(sub_n[f]), 4),
            "vocal": round(float(voc_n[f]), 4),
            "isPeak": f in peak_frames,
        }
        for f in range(n_frames)
    ]
    return entries, voc_n, len(peak_frames)


def load_lyrics_phrases(lyrics_path: Path, duration_sec: float) -> list[dict[str, Any]]:
    """Load and validate user-provided lyric phrases JSON into Remotion phrase entries."""
    with lyrics_path.open("r", encoding="utf-8") as handle:
        raw_data = json.load(handle)

    if isinstance(raw_data, dict) and isinstance(raw_data.get("phrases"), list):
        items = raw_data["phrases"]
    elif isinstance(raw_data, list):
        items = raw_data
    else:
        raise ValueError(
            "Lyrics JSON must be an array of phrase objects or an object with a 'phrases' array."
        )

    phrases: list[dict[str, Any]] = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            raise ValueError(f"Lyrics entry #{idx} must be a JSON object.")
        for required_key in ("startSec", "endSec", "text"):
            if required_key not in item:
                raise ValueError(f"Lyrics entry #{idx} is missing required field '{required_key}'.")

        start_sec = parse_timestamp(item["startSec"])
        end_sec = min(parse_timestamp(item["endSec"]), duration_sec)
        text = str(item["text"]).strip()

        if not text:
            raise ValueError(f"Lyrics entry #{idx} has empty 'text'.")
        if end_sec <= start_sec:
            raise ValueError(
                f"Lyrics entry #{idx} has invalid range startSec={start_sec} >= endSec={end_sec}."
            )

        entry: dict[str, Any] = {
            "startSec": round(start_sec, 4),
            "endSec": round(end_sec, 4),
            "startFrame30": int(round(start_sec * BASE_FPS)),
            "endFrame30": int(round(end_sec * BASE_FPS)),
            "startFrame60": int(round(start_sec * HI_FPS)),
            "endFrame60": int(round(end_sec * HI_FPS)),
            "text": text,
        }

        raw_subs = item.get("subPhrases")
        if raw_subs is not None:
            if not isinstance(raw_subs, list):
                raise ValueError(f"Lyrics entry #{idx} field 'subPhrases' must be an array.")
            sub_phrases: list[dict[str, Any]] = []
            for sub_idx, sub in enumerate(raw_subs):
                if not isinstance(sub, dict):
                    raise ValueError(
                        f"Lyrics entry #{idx} subPhrase #{sub_idx} must be a JSON object."
                    )
                for req in ("startSec", "endSec", "text"):
                    if req not in sub:
                        raise ValueError(
                            f"Lyrics entry #{idx} subPhrase #{sub_idx} missing '{req}'."
                        )
                sub_start = parse_timestamp(sub["startSec"])
                sub_end = min(parse_timestamp(sub["endSec"]), duration_sec)
                sub_text = str(sub["text"]).strip()
                if not sub_text or sub_end <= sub_start:
                    raise ValueError(
                        f"Lyrics entry #{idx} subPhrase #{sub_idx} has invalid text or range."
                    )
                sub_phrases.append(
                    {
                        "startSec": round(sub_start, 4),
                        "endSec": round(sub_end, 4),
                        "startFrame30": int(round(sub_start * BASE_FPS)),
                        "endFrame30": int(round(sub_end * BASE_FPS)),
                        "text": sub_text,
                    }
                )
            if sub_phrases:
                entry["subPhrases"] = sub_phrases

        phrases.append(entry)

    if not phrases:
        raise ValueError("Lyrics JSON contained zero phrases.")

    phrases.sort(key=lambda item: item["startSec"])
    return phrases


def detect_vocal_phrases(
    vocal_env_30fps: Any,
    duration_sec: float,
    bpm: float,
) -> list[dict[str, Any]]:
    """Auto-segment harmonic vocal islands with hysteresis when --lyrics is not supplied."""
    import numpy as np

    n_frames = len(vocal_env_30fps)
    window = min(7, max(1, n_frames))
    smooth = np.convolve(vocal_env_30fps, np.ones(window) / window, mode="same")

    # Hysteresis keeps trailing quiet phrase endings intact instead of clipping early.
    high_thresh = min(0.35, max(0.10, float(np.percentile(smooth, 45)) * 1.25))
    low_thresh = high_thresh * 0.55

    active = np.zeros(n_frames, dtype=bool)
    in_island = False
    for idx in range(n_frames):
        val = float(smooth[idx])
        if not in_island and val >= high_thresh:
            in_island = True
        elif in_island and val < low_thresh:
            in_island = False
        active[idx] = in_island

    raw_spans: list[tuple[int, int]] = []
    start_idx: int | None = None
    for idx, flag in enumerate(active):
        if flag and start_idx is None:
            start_idx = idx
        elif not flag and start_idx is not None:
            raw_spans.append((start_idx, idx))
            start_idx = None
    if start_idx is not None:
        raw_spans.append((start_idx, n_frames))

    max_gap_frames = int(round(0.45 * BASE_FPS))
    merged_spans: list[tuple[int, int]] = []
    for s_idx, e_idx in raw_spans:
        if merged_spans and (s_idx - merged_spans[-1][1]) <= max_gap_frames:
            merged_spans[-1] = (merged_spans[-1][0], e_idx)
        else:
            merged_spans.append((s_idx, e_idx))

    min_len_frames = int(round(0.50 * BASE_FPS))
    max_len_frames = int(round(6.50 * BASE_FPS))
    filtered_spans: list[tuple[int, int]] = []
    for s_idx, e_idx in merged_spans:
        if (e_idx - s_idx) < min_len_frames:
            continue
        if (e_idx - s_idx) <= max_len_frames:
            filtered_spans.append((s_idx, e_idx))
            continue

        # Split overly long continuous spans at their deepest internal energy trough.
        cursor = s_idx
        while (e_idx - cursor) > max_len_frames:
            search_lo = cursor + int(round(2.0 * BASE_FPS))
            search_hi = min(e_idx - min_len_frames, cursor + max_len_frames)
            if search_hi <= search_lo:
                break
            split_at = search_lo + int(np.argmin(smooth[search_lo:search_hi]))
            filtered_spans.append((cursor, split_at))
            cursor = split_at
        if (e_idx - cursor) >= min_len_frames:
            filtered_spans.append((cursor, e_idx))

    if not filtered_spans:
        bar_sec = (60.0 / max(bpm, 60.0)) * 4.0
        chunk_sec = max(2.5, min(5.0, bar_sec * 2.0))
        cursor_sec = 0.0
        while cursor_sec < duration_sec - 0.5:
            next_sec = min(duration_sec, cursor_sec + chunk_sec)
            filtered_spans.append(
                (int(round(cursor_sec * BASE_FPS)), int(round(next_sec * BASE_FPS)))
            )
            cursor_sec = next_sec

    phrases: list[dict[str, Any]] = []
    for idx, (s_frame, e_frame) in enumerate(filtered_spans, start=1):
        start_sec = round(s_frame / float(BASE_FPS), 4)
        end_sec = round(min(duration_sec, e_frame / float(BASE_FPS)), 4)
        if end_sec <= start_sec:
            continue
        phrases.append(
            {
                "startSec": start_sec,
                "endSec": end_sec,
                "startFrame30": int(round(start_sec * BASE_FPS)),
                "endFrame30": int(round(end_sec * BASE_FPS)),
                "startFrame60": int(round(start_sec * HI_FPS)),
                "endFrame60": int(round(end_sec * HI_FPS)),
                "text": f"[Phrase {idx}]",
            }
        )
    return phrases


def analyze_audio(args: argparse.Namespace) -> dict[str, Any]:
    import librosa
    import numpy as np
    import soundfile as sf

    input_path = Path(args.input).resolve()
    if not input_path.is_file():
        raise FileNotFoundError(f"Input audio file not found: {args.input}")

    out_audio = Path(args.out_audio)
    out_json = Path(args.out_json)
    lyrics_path = Path(args.lyrics) if args.lyrics else None
    if lyrics_path is not None and not lyrics_path.is_file():
        raise FileNotFoundError(f"Lyrics JSON file not found: {args.lyrics}")

    if args.fps <= 0 or args.fps > 240:
        raise ValueError(f"--fps must be between 1 and 240, got {args.fps}.")

    start_sec = parse_timestamp(args.start)
    end_sec = parse_timestamp(args.end) if args.end is not None else None
    source_duration = probe_audio_duration(input_path)

    with tempfile.TemporaryDirectory(prefix="skill-video-gen-audio-") as tmp_dir:
        tmp_wav = Path(tmp_dir) / "segment.wav"
        trim_start, trim_end = extract_audio_segment(
            input_path=input_path,
            start_sec=start_sec,
            end_sec=end_sec,
            source_duration=source_duration,
            out_mp3=out_audio,
            tmp_wav=tmp_wav,
            keep_wav=args.keep_wav,
        )
        y_stereo, sample_rate = sf.read(str(tmp_wav), always_2d=True)

    y_mono = np.mean(y_stereo, axis=1)
    duration_sec = round(len(y_mono) / float(sample_rate), 6)
    if duration_sec <= 0.1:
        raise ValueError(f"Trimmed audio segment is too short ({duration_sec:.3f}s).")

    y_harm, _ = librosa.effects.hpss(y_mono)
    y_sub = bandpass_filter(y_mono, 20.0, 80.0, sample_rate)
    y_bass = bandpass_filter(y_mono, 20.0, 180.0, sample_rate)
    y_voc = bandpass_filter(y_harm, 350.0, 3500.0, sample_rate)

    hop_sec = HOP_LENGTH / float(sample_rate)
    onset_env = librosa.onset.onset_strength(y=y_mono, sr=sample_rate, hop_length=HOP_LENGTH)
    bass_onset_env = librosa.onset.onset_strength(y=y_bass, sr=sample_rate, hop_length=HOP_LENGTH)
    onset_env_norm = normalize_unit(onset_env)
    bass_onset_env_norm = normalize_unit(bass_onset_env)

    bpm, beat_t0, beats = fit_locked_beat_grid(
        bass_env_norm=bass_onset_env_norm,
        full_env_norm=onset_env_norm,
        hop_sec=hop_sec,
        duration_sec=duration_sec,
        sample_rate=sample_rate,
        manual_bpm=args.bpm,
    )
    onsets = detect_onsets(onset_env, onset_env_norm, sample_rate, duration_sec)

    frame_energy_30fps, voc_env_30fps, peak_count_30 = compute_frame_energy(
        y=y_mono,
        y_bass=y_bass,
        y_sub=y_sub,
        y_voc=y_voc,
        sample_rate=sample_rate,
        duration_sec=duration_sec,
        onsets=onsets,
        fps=BASE_FPS,
    )

    phrases = (
        load_lyrics_phrases(lyrics_path, duration_sec)
        if lyrics_path is not None
        else detect_vocal_phrases(voc_env_30fps, duration_sec, bpm)
    )

    total_frames_30 = len(frame_energy_30fps)
    total_frames_60 = max(1, int(round(duration_sec * HI_FPS)))
    total_frames_120 = max(1, int(round(duration_sec * ULTRA_FPS)))

    payload: dict[str, Any] = {
        "sourceFile": input_path.name,
        "sourceDurationSec": round(source_duration, 6),
        "trimStartSec": round(trim_start, 4),
        "trimEndSec": round(trim_end, 4),
        "durationSec": duration_sec,
        "sampleRate": int(sample_rate),
        "channels": int(y_stereo.shape[1]),
        "fps": int(args.fps),
        "totalFrames30": total_frames_30,
        "totalFrames60": total_frames_60,
        "totalFrames120": total_frames_120,
        "bpm": bpm,
        "beatPhaseOffsetSec": beat_t0,
        "beatCount": len(beats),
        "onsetCount": len(onsets),
        "peakFrameCount30": peak_count_30,
        "beats": beats,
        "onsets": onsets,
        "frameEnergy30fps": frame_energy_30fps,
        "phrases": phrases,
    }

    if args.fps != BASE_FPS:
        custom_energy, _, custom_peaks = compute_frame_energy(
            y=y_mono,
            y_bass=y_bass,
            y_sub=y_sub,
            y_voc=y_voc,
            sample_rate=sample_rate,
            duration_sec=duration_sec,
            onsets=onsets,
            fps=args.fps,
        )
        payload["totalFrames"] = len(custom_energy)
        payload["peakFrameCount"] = custom_peaks
        payload["frameEnergy"] = custom_energy

    out_json.parent.mkdir(parents=True, exist_ok=True)
    with out_json.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)

    return payload


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Trim an audio segment to 48kHz stereo 192k MP3 and generate locked-BPM beat, "
            "onset, per-frame energy, and phrase JSON for Remotion music videos."
        )
    )
    parser.add_argument(
        "--input",
        required=True,
        help="Path to source audio file (.mp3, .wav, .m4a, .flac, .ogg).",
    )
    parser.add_argument(
        "--start",
        default="0",
        help="Segment start timestamp in seconds or MM:SS (default: 0).",
    )
    parser.add_argument(
        "--end",
        default=None,
        help="Optional segment end timestamp in seconds or MM:SS (defaults to track end).",
    )
    parser.add_argument(
        "--out-audio",
        default="public/audio/segment.mp3",
        help="Output path for trimmed 48kHz stereo 192k MP3 (default: public/audio/segment.mp3).",
    )
    parser.add_argument(
        "--out-json",
        default="src/goal-2-music-video/data/audio-analysis.json",
        help=(
            "Output path for analysis JSON "
            "(default: src/goal-2-music-video/data/audio-analysis.json)."
        ),
    )
    parser.add_argument(
        "--lyrics",
        default=None,
        help="Optional JSON file with [{startSec, endSec, text, subPhrases?}] aligned to segment.",
    )
    parser.add_argument(
        "--bpm",
        type=float,
        default=None,
        help="Optional manual BPM override; otherwise auto-fits a locked BPM grid on 20-180Hz bass.",
    )
    parser.add_argument(
        "--fps",
        type=int,
        default=DEFAULT_OUTPUT_FPS,
        help="Primary video frame rate for energy analysis (default: 60).",
    )
    parser.add_argument(
        "--keep-wav",
        action="store_true",
        help="Save the extracted 48kHz PCM WAV alongside --out-audio.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        payload = analyze_audio(args)
    except ImportError as exc:
        print(
            f"[analyze-audio] Missing Python package: {exc.name or exc}. "
            "Install dependencies with: pip install -r scripts/requirements-audio.txt",
            file=sys.stderr,
        )
        return 1
    except FileNotFoundError as exc:
        missing = exc.filename or str(exc)
        if missing in ("ffmpeg", "ffprobe"):
            print(
                f"[analyze-audio] Required binary '{missing}' not found on PATH. "
                "Install FFmpeg and ensure both ffmpeg and ffprobe are available on PATH.",
                file=sys.stderr,
            )
        else:
            print(f"[analyze-audio] File not found: {exc}", file=sys.stderr)
        return 1
    except subprocess.CalledProcessError as exc:
        detail = (exc.stderr or "").strip() or f"exit code {exc.returncode}"
        cmd_name = exc.cmd[0] if isinstance(exc.cmd, list) and exc.cmd else "subprocess"
        print(f"[analyze-audio] {cmd_name} failed: {detail}", file=sys.stderr)
        return 1
    except json.JSONDecodeError as exc:
        print(
            f"[analyze-audio] Invalid lyrics JSON at line {exc.lineno}, column {exc.colno}: {exc.msg}",
            file=sys.stderr,
        )
        return 1
    except ValueError as exc:
        print(f"[analyze-audio] Invalid input: {exc}", file=sys.stderr)
        return 1
    except OSError as exc:
        print(f"[analyze-audio] Filesystem error: {exc}", file=sys.stderr)
        return 1

    print(
        f"[analyze-audio] Wrote {args.out_audio} and {args.out_json} "
        f"(duration={payload['durationSec']:.2f}s, bpm={payload['bpm']}, "
        f"beats={payload['beatCount']}, onsets={payload['onsetCount']}, "
        f"phrases={len(payload['phrases'])})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
