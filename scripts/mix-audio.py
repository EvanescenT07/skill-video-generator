#!/usr/bin/env python3
"""Mix voiceover, procedural SFX foley, and BGM/synth bed with RMS sidechain ducking and -14 LUFS mastering."""

from __future__ import annotations

import argparse
import json
import logging
import math
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfiltfilt

LOGGER = logging.getLogger("mix-audio")

TARGET_CHANNELS = 2
TARGET_MP3_BITRATE = "192k"
SUPPORTED_SFX = ("whoosh", "tap", "click", "chime", "thump", "riser")


def _highpass(signal: np.ndarray, sample_rate: int, cutoff_hz: float) -> np.ndarray:
    if len(signal) <= 32:
        return signal
    sos = butter(4, cutoff_hz, btype="highpass", fs=sample_rate, output="sos")
    return sosfiltfilt(sos, signal)


def _lowpass(signal: np.ndarray, sample_rate: int, cutoff_hz: float) -> np.ndarray:
    if len(signal) <= 32:
        return signal
    sos = butter(4, cutoff_hz, btype="lowpass", fs=sample_rate, output="sos")
    return sosfiltfilt(sos, signal)


def _bandpass(signal: np.ndarray, sample_rate: int, low_hz: float, high_hz: float) -> np.ndarray:
    if len(signal) <= 32:
        return signal
    nyquist = 0.5 * float(sample_rate)
    safe_high = min(high_hz, nyquist * 0.92)
    safe_low = min(low_hz, safe_high * 0.8)
    sos = butter(3, [safe_low, safe_high], btype="bandpass", fs=sample_rate, output="sos")
    return sosfiltfilt(sos, signal)


def _pan_mono_to_stereo(mono: np.ndarray, pan: float) -> np.ndarray:
    """Apply constant-power stereo panning with pan in [0.0, 1.0]."""
    clamped = min(1.0, max(0.0, float(pan)))
    left_gain = math.sqrt(1.0 - clamped)
    right_gain = math.sqrt(clamped)
    return np.stack([mono * left_gain, mono * right_gain], axis=1)


def decode_stereo_audio(src_path: Path, sample_rate: int) -> np.ndarray:
    """Decode any audio file via ffmpeg into float64 stereo PCM at target sample_rate."""
    if not src_path.is_file():
        raise FileNotFoundError(f"Audio file not found: {src_path}")

    with tempfile.TemporaryDirectory(prefix="mix_dec_") as tmp_dir:
        wav_path = Path(tmp_dir) / "decoded.wav"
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
            str(sample_rate),
            "-ac",
            str(TARGET_CHANNELS),
            "-c:a",
            "pcm_f32le",
            str(wav_path),
        ]
        subprocess.run(cmd, check=True, capture_output=True, text=True)
        samples, read_sr = sf.read(str(wav_path), dtype="float64")
        if read_sr != sample_rate:
            raise ValueError(f"Decoded sample rate {read_sr} does not match expected {sample_rate}.")
        if samples.ndim == 1:
            return np.stack([samples, samples], axis=1)
        if samples.shape[1] != 2:
            mono = np.mean(samples, axis=1)
            return np.stack([mono, mono], axis=1)
        return np.asarray(samples, dtype=np.float64)


def make_sfx_whoosh(sample_rate: int, rng: np.random.Generator, pan: float = 0.5) -> np.ndarray:
    """Synthesize smooth stereo air sweep transition."""
    dur = 0.34
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    env = np.sin(math.pi * (t / dur)) ** 1.5
    noise_l = _bandpass(rng.standard_normal(n), sample_rate, 280.0, 1750.0)
    noise_r = _bandpass(rng.standard_normal(n), sample_rate, 320.0, 1850.0)
    air = np.sin(2.0 * math.pi * (180.0 + 360.0 * (t / dur)) * t) * 0.24
    stereo = np.stack([(noise_l * 0.55 + air) * env, (noise_r * 0.55 + air) * env], axis=1)
    pan_stereo = _pan_mono_to_stereo(np.ones(n, dtype=np.float64), pan)
    return stereo * pan_stereo * 0.32


def make_sfx_tap(sample_rate: int, pan: float = 0.5) -> np.ndarray:
    """Synthesize crisp UI glass tap."""
    dur = 0.065
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    sweep = 640.0 + 960.0 * np.exp(-t / 0.006)
    phase = 2.0 * math.pi * np.cumsum(sweep) / float(sample_rate)
    glass = np.sin(phase) * np.exp(-t / 0.011)
    tick = np.sin(2.0 * math.pi * 2650.0 * t) * np.exp(-t / 0.004) * 0.35
    body = np.sin(2.0 * math.pi * 380.0 * t) * np.exp(-t / 0.018) * 0.40
    mono = (glass + tick + body) * np.minimum(1.0, t / 0.0015) * 0.30
    return _pan_mono_to_stereo(mono, pan)


def make_sfx_click(sample_rate: int, rng: np.random.Generator, pan: float = 0.5) -> np.ndarray:
    """Synthesize tight mechanical UI micro-click."""
    dur = 0.032
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    transient = _bandpass(rng.standard_normal(n), sample_rate, 1600.0, 5200.0) * np.exp(-t / 0.0035)
    body = np.sin(2.0 * math.pi * 1150.0 * t) * np.exp(-t / 0.005) * 0.45
    mono = (transient * 0.65 + body) * np.minimum(1.0, t / 0.0008) * 0.34
    return _pan_mono_to_stereo(mono, pan)


def make_sfx_chime(sample_rate: int, pan: float = 0.5) -> np.ndarray:
    """Synthesize two-note warm confirmation chime."""
    dur = 0.55
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    n1 = (
        np.sin(2.0 * math.pi * 523.25 * t)
        + 0.18 * np.sin(2.0 * math.pi * 1046.50 * t) * np.exp(-t / 0.12)
    ) * np.exp(-t / 0.22) * np.minimum(1.0, t / 0.008)

    t2 = np.maximum(0.0, t - 0.075)
    gate2 = (t >= 0.075).astype(np.float64)
    n2 = (
        np.sin(2.0 * math.pi * 783.99 * t2)
        + 0.18 * np.sin(2.0 * math.pi * 1567.98 * t2) * np.exp(-t2 / 0.12)
    ) * np.exp(-t2 / 0.28) * np.minimum(1.0, t2 / 0.008) * gate2

    mono = (n1 * 0.55 + n2 * 0.55) * 0.28
    stereo = _pan_mono_to_stereo(mono, pan)
    stereo[:, 0] += n1 * 0.04
    stereo[:, 1] += n2 * 0.04
    return stereo


def make_sfx_thump(sample_rate: int, pan: float = 0.5) -> np.ndarray:
    """Synthesize punchy sub-bass impact thump."""
    dur = 0.22
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    freq_sweep = 48.0 + 95.0 * np.exp(-t / 0.024)
    phase = 2.0 * math.pi * np.cumsum(freq_sweep) / float(sample_rate)
    body = np.sin(phase) * np.exp(-t / 0.075) * np.minimum(1.0, t / 0.002)
    punch = np.sin(2.0 * math.pi * 220.0 * t) * np.exp(-t / 0.012) * 0.22
    mono = (body + punch) * 0.42
    return _pan_mono_to_stereo(mono, pan)


def make_sfx_riser(sample_rate: int, rng: np.random.Generator, pan: float = 0.5) -> np.ndarray:
    """Synthesize ascending tension riser leading to a reveal cut."""
    dur = 0.65
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    progress = t / dur
    env = (progress ** 1.8) * np.minimum(1.0, (dur - t) / 0.025)
    freq = 160.0 + 680.0 * (progress ** 2.0)
    phase = 2.0 * math.pi * np.cumsum(freq) / float(sample_rate)
    sweep = np.sin(phase) * 0.45
    air = _bandpass(rng.standard_normal(n), sample_rate, 900.0, 4600.0) * 0.35
    mono = (sweep + air) * env * 0.30
    return _pan_mono_to_stereo(mono, pan)


def synthesize_sfx(name: str, sample_rate: int, rng: np.random.Generator, pan: float = 0.5) -> np.ndarray:
    """Dispatch procedural foley generator by name."""
    key = name.strip().lower()
    if key == "whoosh":
        return make_sfx_whoosh(sample_rate, rng, pan=pan)
    if key == "tap":
        return make_sfx_tap(sample_rate, pan=pan)
    if key == "click":
        return make_sfx_click(sample_rate, rng, pan=pan)
    if key == "chime":
        return make_sfx_chime(sample_rate, pan=pan)
    if key == "thump":
        return make_sfx_thump(sample_rate, pan=pan)
    if key == "riser":
        return make_sfx_riser(sample_rate, rng, pan=pan)
    raise ValueError(f"Unsupported SFX {name!r}. Supported SFX: {', '.join(SUPPORTED_SFX)}.")


def add_stereo_at(dest: np.ndarray, src: np.ndarray, start_sec: float, sample_rate: int, gain: float = 1.0) -> None:
    """Mix a stereo buffer into dest at start_sec with clipping-free bounds handling."""
    s0 = int(round(start_sec * sample_rate))
    if s0 >= len(dest) or s0 + len(src) <= 0:
        return
    src_offset = max(0, -s0)
    dst_start = max(0, s0)
    copy_len = min(len(src) - src_offset, len(dest) - dst_start)
    if copy_len > 0:
        dest[dst_start : dst_start + copy_len] += src[src_offset : src_offset + copy_len] * gain


def _make_ep_chord(chord_freqs: list[float], dur_sec: float, sample_rate: int, phase_offset: float) -> np.ndarray:
    n = max(1, int(round(dur_sec * sample_rate)))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    attack = np.minimum(1.0, t / 0.024)
    body_env = np.exp(-t / 2.8) * 0.72 + 0.28
    left = np.zeros(n, dtype=np.float64)
    right = np.zeros(n, dtype=np.float64)

    for idx, freq in enumerate(chord_freqs):
        detune = 0.35 * ((idx % 2) * 2 - 1)
        p0 = phase_offset + idx * 0.7
        sig_l = (
            np.sin(2.0 * math.pi * (freq + detune) * t + p0)
            + 0.22 * np.sin(2.0 * math.pi * 2.0 * (freq + detune) * t + p0) * np.exp(-t / 1.1)
        )
        sig_r = (
            np.sin(2.0 * math.pi * (freq - detune) * t + p0 + 0.25)
            + 0.22 * np.sin(2.0 * math.pi * 2.0 * (freq - detune) * t + p0 + 0.25) * np.exp(-t / 1.1)
        )
        pan = 0.45 + 0.10 * ((idx % 3) - 1)
        left += sig_l * (1.0 - pan)
        right += sig_r * pan

    fade_out = min(int(0.060 * sample_rate), n // 4)
    if fade_out > 0:
        ramp = np.linspace(1.0, 0.0, fade_out)
        left[-fade_out:] *= ramp
        right[-fade_out:] *= ramp

    env = attack * body_env
    return np.stack([left * env, right * env], axis=1) / max(1.0, float(len(chord_freqs)))


def _make_pluck(freq: float, sample_rate: int, pan: float) -> np.ndarray:
    dur = 0.22
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / 0.085)
    mono = (
        np.sin(2.0 * math.pi * freq * t)
        + 0.14 * np.sin(2.0 * math.pi * 3.98 * freq * t) * np.exp(-t / 0.022)
    ) * env
    return _pan_mono_to_stereo(mono, pan)


def _make_bass(freq: float, dur_sec: float, sample_rate: int) -> np.ndarray:
    n = max(1, int(round(dur_sec * sample_rate)))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    env = np.minimum(1.0, t / 0.015) * np.exp(-t / max(0.35, dur_sec * 0.75))
    mono = (np.sin(2.0 * math.pi * freq * t) + 0.28 * np.sin(2.0 * math.pi * 2.0 * freq * t) * np.exp(-t / 0.45)) * env
    fade_out = min(int(0.025 * sample_rate), n // 4)
    if fade_out > 0:
        mono[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)
    return np.stack([mono, mono], axis=1)


def _make_soft_kick(sample_rate: int) -> np.ndarray:
    dur = 0.18
    n = int(round(dur * sample_rate))
    t = np.arange(n, dtype=np.float64) / float(sample_rate)
    freq_sweep = 46.0 + 70.0 * np.exp(-t / 0.025)
    phase = 2.0 * math.pi * np.cumsum(freq_sweep) / float(sample_rate)
    mono = np.sin(phase) * np.exp(-t / 0.068) * np.minimum(1.0, t / 0.003)
    return np.stack([mono, mono], axis=1)


def synthesize_corporate_bed(total_sec: float, bpm: float, sample_rate: int, seed: int) -> np.ndarray:
    """Generate a deterministic minimal corporate/tech instrumental bed."""
    if bpm <= 20.0 or bpm > 240.0:
        raise ValueError(f"--synth-bed-bpm must be within (20, 240], got {bpm!r}.")

    rng = np.random.default_rng(seed)
    total_samples = max(1, int(round(total_sec * sample_rate)))
    bed_chords = np.zeros((total_samples, 2), dtype=np.float64)
    bed_arp = np.zeros((total_samples, 2), dtype=np.float64)
    bed_bass = np.zeros((total_samples, 2), dtype=np.float64)
    bed_drums = np.zeros((total_samples, 2), dtype=np.float64)

    beat_sec = 60.0 / bpm
    bar_sec = 4.0 * beat_sec

    progression = [
        {"bass": 87.31, "chord": [174.61, 220.00, 261.63, 329.63], "arp": [349.23, 440.00, 523.25, 659.25]},
        {"bass": 82.41, "chord": [164.81, 196.00, 261.63, 392.00], "arp": [329.63, 392.00, 523.25, 659.25]},
        {"bass": 73.42, "chord": [146.83, 220.00, 261.63, 329.63], "arp": [349.23, 440.00, 523.25, 659.25]},
        {"bass": 58.27, "chord": [174.61, 220.00, 233.08, 293.66], "arp": [293.66, 349.23, 440.00, 587.33]},
    ]
    arp_offsets = (0.0, 0.75, 1.5, 2.0, 2.75, 3.5)
    arp_pattern = (0, 2, 1, 3, 2, 1)
    kick = _make_soft_kick(sample_rate)

    num_bars = int(math.ceil(total_sec / bar_sec)) + 1
    for bar_idx in range(num_bars):
        bar_start = bar_idx * bar_sec
        if bar_start >= total_sec - 0.3:
            break
        prog = progression[(bar_idx // 2) % len(progression)]

        if bar_idx % 2 == 0:
            ep_dur = min(bar_sec * 2.02, max(0.6, total_sec - bar_start))
            ep = _make_ep_chord(prog["chord"], ep_dur, sample_rate, phase_offset=bar_idx * 0.4)
            add_stereo_at(bed_chords, ep, bar_start, sample_rate, gain=0.42)

        for step_idx, (beat_off, note_idx) in enumerate(zip(arp_offsets, arp_pattern)):
            t_note = bar_start + beat_off * beat_sec
            if t_note >= total_sec - 0.8:
                continue
            pan = 0.36 if (step_idx % 2 == 0) else 0.64
            pluck = _make_pluck(prog["arp"][note_idx], sample_rate, pan=pan)
            add_stereo_at(bed_arp, pluck, t_note, sample_rate, gain=0.22)

        if bar_start < total_sec - 0.9:
            bass_dur = min(bar_sec * 0.95, total_sec - bar_start - 0.3)
            if bass_dur > 0.25:
                bass = _make_bass(prog["bass"], bass_dur, sample_rate)
                add_stereo_at(bed_bass, bass, bar_start, sample_rate, gain=0.40)

            for beat_in_bar in (0, 2):
                t_beat = bar_start + beat_in_bar * beat_sec
                if t_beat < total_sec - 1.0:
                    add_stereo_at(bed_drums, kick, t_beat, sample_rate, gain=0.34 if beat_in_bar == 0 else 0.26)

            for step in range(8):
                t_hat = bar_start + step * 0.5 * beat_sec
                if t_hat >= total_sec - 1.0:
                    break
                hat_n = int(round(0.035 * sample_rate))
                hat_t = np.arange(hat_n, dtype=np.float64) / float(sample_rate)
                hat_noise = _bandpass(rng.standard_normal(hat_n), sample_rate, 5200.0, 9200.0)
                hat_mono = hat_noise * np.exp(-hat_t / 0.010) * np.minimum(1.0, hat_t / 0.002)
                hat_stereo = _pan_mono_to_stereo(hat_mono, 0.45 if step % 2 == 0 else 0.55)
                add_stereo_at(bed_drums, hat_stereo, t_hat, sample_rate, gain=0.07)

    for ch in range(2):
        bed_chords[:, ch] = _lowpass(_highpass(bed_chords[:, ch], sample_rate, 110.0), sample_rate, 2200.0)
        bed_arp[:, ch] = _lowpass(_highpass(bed_arp[:, ch], sample_rate, 220.0), sample_rate, 2400.0)
        bed_bass[:, ch] = _lowpass(_highpass(bed_bass[:, ch], sample_rate, 35.0), sample_rate, 240.0)

    mix = bed_chords + bed_arp + bed_bass + bed_drums
    fade_in_n = min(int(0.15 * sample_rate), total_samples // 8)
    fade_out_n = min(int(1.20 * sample_rate), total_samples // 3)
    if fade_in_n > 0:
        mix[:fade_in_n] *= np.linspace(0.0, 1.0, fade_in_n)[:, None]
    if fade_out_n > 0:
        mix[-fade_out_n:] *= (np.linspace(1.0, 0.0, fade_out_n) ** 1.5)[:, None]
    return mix


def fit_bgm_to_length(bgm: np.ndarray, total_samples: int, sample_rate: int) -> np.ndarray:
    """Loop or trim external BGM stereo buffer cleanly to match total_samples."""
    if len(bgm) == 0:
        return np.zeros((total_samples, 2), dtype=np.float64)

    if len(bgm) >= total_samples:
        out = bgm[:total_samples].copy()
    else:
        xfade = min(int(0.5 * sample_rate), len(bgm) // 4)
        out = np.zeros((total_samples, 2), dtype=np.float64)
        cursor = 0
        while cursor < total_samples:
            chunk = bgm
            remaining = total_samples - cursor
            copy_len = min(len(chunk), remaining)
            if cursor > 0 and xfade > 8 and copy_len > xfade:
                fade_in = np.linspace(0.0, 1.0, xfade)[:, None]
                fade_out = np.linspace(1.0, 0.0, xfade)[:, None]
                out[cursor : cursor + xfade] = out[cursor : cursor + xfade] * fade_out + chunk[:xfade] * fade_in
                out[cursor + xfade : cursor + copy_len] = chunk[xfade:copy_len]
            else:
                out[cursor : cursor + copy_len] = chunk[:copy_len]
            cursor += max(1, copy_len - xfade)

    fade_out_n = min(int(1.0 * sample_rate), total_samples // 4)
    if fade_out_n > 0:
        out[-fade_out_n:] *= np.linspace(1.0, 0.0, fade_out_n)[:, None]
    return out


def compute_ducking_envelope(
    vo_mono: np.ndarray,
    sample_rate: int,
    *,
    duck_db: float = -8.0,
    attack_ms: float = 30.0,
    release_ms: float = 280.0,
) -> np.ndarray:
    """Compute asymmetric RMS sidechain ducking gain envelope for the music bed."""
    n = len(vo_mono)
    if n == 0:
        return np.ones(0, dtype=np.float64)

    win_rms = max(1, int(round(0.030 * sample_rate)))
    kernel = np.ones(win_rms, dtype=np.float64) / float(win_rms)
    rms = np.sqrt(np.convolve(vo_mono ** 2, kernel, mode="same"))

    speech_level = np.clip((rms - 0.012) / 0.055, 0.0, 1.0)
    target_gain = 1.0 - speech_level * (1.0 - 10.0 ** (duck_db / 20.0))

    # Downsample to 200 Hz control grid for fast asymmetric follower, then interpolate smoothly.
    hop = max(1, int(round(0.005 * sample_rate)))
    ctrl_rate = sample_rate / float(hop)
    ctrl_targets = target_gain[::hop]
    att_coeff = math.exp(-1.0 / max(1e-4, (attack_ms / 1000.0) * ctrl_rate))
    rel_coeff = math.exp(-1.0 / max(1e-4, (release_ms / 1000.0) * ctrl_rate))

    ctrl_env = np.empty_like(ctrl_targets)
    cur = 1.0
    for idx, tgt in enumerate(ctrl_targets):
        coeff = att_coeff if tgt < cur else rel_coeff
        cur = coeff * cur + (1.0 - coeff) * float(tgt)
        ctrl_env[idx] = cur

    ctrl_x = np.arange(len(ctrl_env), dtype=np.float64) * float(hop)
    sample_x = np.arange(n, dtype=np.float64)
    return np.interp(sample_x, ctrl_x, ctrl_env)


def soft_limit(stereo: np.ndarray, ceiling_db: float = -1.2) -> np.ndarray:
    """Apply smooth tanh soft saturation and brickwall ceiling cap."""
    ceiling = 10.0 ** (ceiling_db / 20.0)
    peak = float(np.max(np.abs(stereo))) if stereo.size > 0 else 0.0
    if peak <= ceiling:
        return stereo
    drive = 1.15
    shaped = np.tanh(stereo * drive) / math.tanh(drive)
    max_after = float(np.max(np.abs(shaped)))
    if max_after > ceiling:
        shaped *= ceiling / max_after
    return shaped


def collect_sfx_cues(
    timeline_path: Path | None,
    sfx_events_path: Path | None,
) -> list[tuple[float, str, float, float]]:
    """Collect `(time_sec, sfx_name, gain, pan)` cues from timeline and optional SFX JSON."""
    cues: list[tuple[float, str, float, float]] = []

    if timeline_path is not None:
        if not timeline_path.is_file():
            raise FileNotFoundError(f"Timeline JSON not found: {timeline_path}")
        with timeline_path.open("r", encoding="utf-8") as handle:
            timeline = json.load(handle)
        beats = timeline.get("beats", []) if isinstance(timeline, dict) else []
        for beat in beats:
            if not isinstance(beat, dict):
                continue
            primary_sfx = beat.get("primarySfx")
            action_sec = beat.get("actionSec")
            if primary_sfx and action_sec is not None:
                cues.append((float(action_sec), str(primary_sfx), 1.0, 0.48))

            secondary_sfx = beat.get("secondarySfx")
            secondary_sec = beat.get("secondarySec")
            if secondary_sfx and secondary_sec is not None:
                cues.append((float(secondary_sec), str(secondary_sfx), 0.88, 0.52))

    if sfx_events_path is not None:
        if not sfx_events_path.is_file():
            raise FileNotFoundError(f"SFX events JSON not found: {sfx_events_path}")
        with sfx_events_path.open("r", encoding="utf-8") as handle:
            raw = json.load(handle)
        events = raw if isinstance(raw, list) else raw.get("events", []) if isinstance(raw, dict) else None
        if events is None:
            raise ValueError("SFX events JSON must be an array or an object with 'events'.")
        for idx, ev in enumerate(events):
            if not isinstance(ev, dict):
                raise ValueError(f"SFX event at index {idx} must be an object.")
            sfx_name = ev.get("sfx", ev.get("type", ev.get("name")))
            time_val = ev.get("timeSec", ev.get("time_sec", ev.get("at")))
            if not sfx_name or time_val is None:
                raise ValueError(f"SFX event at index {idx} requires 'sfx' and 'timeSec'.")
            gain = float(ev.get("gain", 1.0))
            pan = float(ev.get("pan", 0.5))
            cues.append((float(time_val), str(sfx_name), gain, pan))

    return cues


def _parse_loudnorm_json(stderr_text: str) -> dict[str, str] | None:
    match = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", stderr_text, flags=re.DOTALL)
    if not match:
        return None
    try:
        parsed = json.loads(match.group(0))
    except json.JSONDecodeError:
        return None
    if not isinstance(parsed, dict):
        return None
    input_i = str(parsed.get("input_i", ""))
    if not input_i or input_i == "-inf":
        return None
    required = ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")
    if not all(k in parsed for k in required):
        return None
    return {k: str(parsed[k]) for k in required}


def master_to_mp3_loudnorm(
    master_stereo: np.ndarray,
    out_mp3: Path,
    sample_rate: int,
    target_lufs: float,
) -> str:
    """Normalize loudness via FFmpeg two-pass loudnorm (with single-pass fallback) and encode MP3."""
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="mix_norm_") as tmp_dir:
        master_wav = Path(tmp_dir) / "pre_norm.wav"
        sf.write(str(master_wav), master_stereo, sample_rate, subtype="PCM_24")

        base_filter = f"loudnorm=I={target_lufs:.2f}:TP=-1.5:LRA=11"
        pass1_cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(master_wav),
            "-af",
            f"{base_filter}:print_format=json",
            "-f",
            "null",
            os.devnull,
        ]
        pass1 = subprocess.run(pass1_cmd, check=False, capture_output=True, text=True)
        measured = _parse_loudnorm_json(pass1.stderr) if pass1.returncode == 0 else None

        if measured is not None:
            pass2_filter = (
                f"{base_filter}:measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:"
                f"measured_LRA={measured['input_lra']}:measured_thresh={measured['input_thresh']}:"
                f"offset={measured['target_offset']}:linear=true:print_format=summary"
            )
            mode = "two-pass"
        else:
            LOGGER.warning("Two-pass loudnorm measurement unavailable; falling back to single-pass loudnorm.")
            pass2_filter = base_filter
            mode = "single-pass"

        pass2_cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(master_wav),
            "-af",
            pass2_filter,
            "-vn",
            "-ar",
            str(sample_rate),
            "-ac",
            str(TARGET_CHANNELS),
            "-c:a",
            "libmp3lame",
            "-b:a",
            TARGET_MP3_BITRATE,
            str(out_mp3),
        ]
        try:
            subprocess.run(pass2_cmd, check=True, capture_output=True, text=True)
        except subprocess.CalledProcessError as exc:
            if mode == "two-pass":
                LOGGER.warning("Two-pass loudnorm failed (%s); retrying single-pass loudnorm.", exc.stderr)
                fallback_cmd = list(pass2_cmd)
                fallback_cmd[fallback_cmd.index(pass2_filter)] = base_filter
                subprocess.run(fallback_cmd, check=True, capture_output=True, text=True)
                mode = "single-pass"
            else:
                raise

        return mode


def run_mix_audio(args: argparse.Namespace) -> int:
    """Decode stems, synthesize foley/bed, duck BGM under VO, and master MP3."""
    sample_rate = int(args.sample_rate)
    if sample_rate <= 0:
        raise ValueError(f"--sample-rate must be positive, got {sample_rate}.")

    vo_path = Path(args.vo)
    out_path = Path(args.out)
    timeline_path = Path(args.timeline) if args.timeline else None
    sfx_events_path = Path(args.sfx_events) if args.sfx_events else None

    vo_stereo = decode_stereo_audio(vo_path, sample_rate)
    total_samples = len(vo_stereo)
    total_sec = total_samples / float(sample_rate)
    vo_mono = np.mean(vo_stereo, axis=1)

    if args.bgm:
        bgm_raw = decode_stereo_audio(Path(args.bgm), sample_rate)
        bed_stereo = fit_bgm_to_length(bgm_raw, total_samples, sample_rate)
    elif args.synth_bed_bpm is not None:
        bed_stereo = synthesize_corporate_bed(
            total_sec=total_sec,
            bpm=float(args.synth_bed_bpm),
            sample_rate=sample_rate,
            seed=int(args.seed),
        )
    else:
        bed_stereo = np.zeros((total_samples, 2), dtype=np.float64)

    bgm_gain = 10.0 ** (float(args.bgm_gain_db) / 20.0)
    duck_env = compute_ducking_envelope(
        vo_mono,
        sample_rate,
        duck_db=float(args.duck_db),
        attack_ms=30.0,
        release_ms=280.0,
    )
    bed_ducked = bed_stereo * bgm_gain * duck_env[:, None]

    sfx_bus = np.zeros((total_samples, 2), dtype=np.float64)
    cues = collect_sfx_cues(timeline_path, sfx_events_path)
    rng = np.random.default_rng(int(args.seed))
    sfx_gain = 10.0 ** (float(args.sfx_gain_db) / 20.0)
    for time_sec, sfx_name, cue_gain, pan in cues:
        sfx_buf = synthesize_sfx(sfx_name, sample_rate, rng, pan=pan)
        add_stereo_at(sfx_bus, sfx_buf, time_sec, sample_rate, gain=cue_gain * sfx_gain)

    master = soft_limit(vo_stereo + bed_ducked + sfx_bus, ceiling_db=-1.2)
    norm_mode = master_to_mp3_loudnorm(
        master,
        out_path,
        sample_rate=sample_rate,
        target_lufs=float(args.target_lufs),
    )

    print(
        f"[mix-audio] Wrote {out_path} (duration={total_sec:.2f}s, cues={len(cues)}, "
        f"loudnorm={norm_mode}, target={float(args.target_lufs):.1f} LUFS)"
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Mix VO, procedural foley SFX, and BGM/synth bed with sidechain ducking and -14 LUFS mastering."
    )
    parser.add_argument("--vo", required=True, help="Input voiceover audio file path.")
    parser.add_argument("--out", required=True, help="Output mastered 48kHz stereo MP3 path.")
    parser.add_argument("--timeline", default=None, help="Optional vo-timeline.json path for primarySfx/secondarySfx cues.")
    parser.add_argument("--bgm", default=None, help="Optional background music file path.")
    parser.add_argument("--synth-bed-bpm", type=float, default=None, help="Optional BPM for procedural minimal bed when --bgm is omitted.")
    parser.add_argument("--sfx-events", default=None, help="Optional JSON file with [{timeSec, sfx, gain?, pan?}].")
    parser.add_argument("--duck-db", type=float, default=-8.0, help="Music ducking attenuation in dB during speech (default: -8.0).")
    parser.add_argument("--bgm-gain-db", type=float, default=-12.0, help="Music bed base gain in dB (default: -12.0).")
    parser.add_argument("--sfx-gain-db", type=float, default=-4.0, help="SFX bus base gain in dB (default: -4.0).")
    parser.add_argument("--target-lufs", type=float, default=-14.0, help="Integrated loudness target in LUFS (default: -14.0).")
    parser.add_argument("--sample-rate", type=int, default=48000, help="Processing sample rate in Hz (default: 48000).")
    parser.add_argument("--seed", type=int, default=42, help="Deterministic RNG seed for procedural foley/bed (default: 42).")
    return parser


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        return run_mix_audio(args)
    except FileNotFoundError as exc:
        missing = exc.filename or str(exc)
        if missing in ("ffmpeg", "ffprobe"):
            print(f"[mix-audio] Required binary '{missing}' not found on PATH.", file=sys.stderr)
        else:
            print(f"[mix-audio] File not found: {exc}", file=sys.stderr)
        return 1
    except subprocess.CalledProcessError as exc:
        detail = (exc.stderr or "").strip() or f"exit code {exc.returncode}"
        LOGGER.error("ffmpeg subprocess failed: %s", detail)
        print(f"[mix-audio] ffmpeg failed: {detail}", file=sys.stderr)
        return 1
    except json.JSONDecodeError as exc:
        LOGGER.error("Invalid JSON at line %d, column %d: %s", exc.lineno, exc.colno, exc.msg)
        print(f"[mix-audio] Invalid JSON: {exc.msg} (line {exc.lineno})", file=sys.stderr)
        return 1
    except (ValueError, OSError) as exc:
        LOGGER.error("%s", exc)
        print(f"[mix-audio] Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
