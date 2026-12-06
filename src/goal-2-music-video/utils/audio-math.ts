import rawAnalysis from "../data/audio-analysis.json";
import type { AudioAnalysisData, FrameEnergyEntry } from "../types/coding-lyrics";

export const audioAnalysis = rawAnalysis as AudioAnalysisData;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const SMOOTH_WEIGHTS = [0.1, 0.2, 0.4, 0.2, 0.1] as const;

export type FrameAudioState = {
  readonly rms: number;
  readonly bass: number;
  readonly subBass: number;
  readonly vocal: number;
  readonly beatPulse: number;
  readonly downbeatPulse: number;
  readonly onsetPulse: number;
  readonly isPeak: boolean;
  readonly beatInBar: number;
  readonly currentBar: number;
};

const EMPTY_ENERGY: FrameEnergyEntry = {
  frame: 0,
  sec: 0,
  rms: 0,
  bass: 0,
  subBass: 0,
  vocal: 0,
  isPeak: false,
};

export const getTotalFramesForFps = (
  analysis: AudioAnalysisData,
  fps: number,
): number => {
  const safeFps = Math.max(1, fps);
  if (
    analysis.fps === safeFps &&
    typeof analysis.totalFrames === "number" &&
    analysis.totalFrames > 0
  ) {
    return analysis.totalFrames;
  }
  if (safeFps === 30 && analysis.totalFrames30 > 0) {
    return analysis.totalFrames30;
  }
  if (
    safeFps === 60 &&
    typeof analysis.totalFrames60 === "number" &&
    analysis.totalFrames60 > 0
  ) {
    return analysis.totalFrames60;
  }
  if (
    safeFps === 120 &&
    typeof analysis.totalFrames120 === "number" &&
    analysis.totalFrames120 > 0
  ) {
    return analysis.totalFrames120;
  }
  if (Number.isFinite(analysis.durationSec) && analysis.durationSec > 0) {
    return Math.max(1, Math.round(analysis.durationSec * safeFps));
  }
  return Math.max(1, Math.round(analysis.totalFrames30 * (safeFps / 30)));
};

export const getEnergyAt = (
  frame: number,
  analysis: AudioAnalysisData = audioAnalysis,
  fps = 30,
): FrameEnergyEntry => {
  const safeFps = Math.max(1, fps);
  const useCustomEnergy =
    analysis.fps === safeFps &&
    Array.isArray(analysis.frameEnergy) &&
    analysis.frameEnergy.length > 0;
  const entries = useCustomEnergy
    ? analysis.frameEnergy!
    : analysis.frameEnergy30fps;

  if (entries.length === 0) {
    return EMPTY_ENERGY;
  }

  const sourceFps = useCustomEnergy ? (analysis.fps ?? safeFps) : 30;
  const sec = frame / safeFps;
  const exactIndex =
    safeFps === sourceFps ? Math.round(frame) : sec * sourceFps;
  const clamped = Math.max(0, Math.min(entries.length - 1, exactIndex));
  const lo = Math.floor(clamped);
  const hi = Math.min(entries.length - 1, Math.ceil(clamped));
  const t = clamped - lo;

  if (lo === hi || t <= 1e-6) {
    return entries[lo];
  }

  const loEntry = entries[lo];
  const hiEntry = entries[hi];
  return {
    frame: Math.round(lerp(loEntry.frame, hiEntry.frame, t)),
    sec: lerp(loEntry.sec, hiEntry.sec, t),
    rms: lerp(loEntry.rms, hiEntry.rms, t),
    bass: lerp(loEntry.bass, hiEntry.bass, t),
    subBass: lerp(loEntry.subBass, hiEntry.subBass, t),
    vocal: lerp(loEntry.vocal, hiEntry.vocal, t),
    isPeak: t < 0.5 ? loEntry.isPeak : hiEntry.isPeak,
  };
};

export const getSmoothedMetric = (
  frame: number,
  key: "rms" | "bass" | "subBass" | "vocal",
  analysis: AudioAnalysisData = audioAnalysis,
  fps = 30,
): number => {
  const safeFps = Math.max(1, fps);
  const stepFrames = safeFps / 30;
  let sum = 0;
  for (let i = 0; i < SMOOTH_WEIGHTS.length; i += 1) {
    const offset = i - 2;
    const entry = getEnergyAt(frame + offset * stepFrames, analysis, safeFps);
    sum += entry[key] * SMOOTH_WEIGHTS[i];
  }
  return clamp01(Math.pow(sum, 0.68));
};

const getLatestPulse = (
  frame: number,
  fps: number,
  events: ReadonlyArray<{
    readonly sec: number;
    readonly frame30: number;
    readonly strength: number;
  }>,
  decayRate: number,
): number => {
  const sec = frame / fps;
  const maxDeltaSec = 16 / 30;
  let activePulse = 0;

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    if (fps === 30) {
      if (ev.frame30 > frame) {
        break;
      }
      const delta = frame - ev.frame30;
      if (delta <= 16) {
        const value = ev.strength * Math.exp(-delta * decayRate);
        if (value > activePulse) {
          activePulse = value;
        }
      }
    } else {
      if (ev.sec > sec) {
        break;
      }
      const deltaSec = sec - ev.sec;
      if (deltaSec <= maxDeltaSec) {
        const value = ev.strength * Math.exp(-deltaSec * 30 * decayRate);
        if (value > activePulse) {
          activePulse = value;
        }
      }
    }
  }
  return clamp01(activePulse);
};

export const getFrameAudioState = (
  frame: number,
  analysis: AudioAnalysisData = audioAnalysis,
  fps = 30,
): FrameAudioState => {
  const safeFps = Math.max(1, fps);
  const sec = frame / safeFps;
  const raw = getEnergyAt(frame, analysis, safeFps);
  const rms = getSmoothedMetric(frame, "rms", analysis, safeFps);
  const bass = getSmoothedMetric(frame, "bass", analysis, safeFps);
  const subBass = getSmoothedMetric(frame, "subBass", analysis, safeFps);
  const vocal = getSmoothedMetric(frame, "vocal", analysis, safeFps);

  const beatPulse = getLatestPulse(frame, safeFps, analysis.beats, 0.28);
  const downbeats = analysis.beats.filter((beat) => beat.isDownbeat);
  const downbeatPulse = getLatestPulse(frame, safeFps, downbeats, 0.2);
  const onsetPulse = getLatestPulse(frame, safeFps, analysis.onsets, 0.34);

  let beatInBar = 1;
  let downbeatCount = 0;
  for (let i = 0; i < analysis.beats.length; i += 1) {
    const beat = analysis.beats[i];
    if (safeFps === 30 ? beat.frame30 > frame : beat.sec > sec) {
      break;
    }
    beatInBar = beat.beatInBar;
    if (beat.isDownbeat) {
      downbeatCount += 1;
    }
  }

  return {
    rms,
    bass,
    subBass,
    vocal,
    beatPulse,
    downbeatPulse,
    onsetPulse,
    isPeak: raw.isPeak,
    beatInBar,
    currentBar: Math.max(1, downbeatCount),
  };
};

export const getSpectrumBars = (
  frame: number,
  barCount: number,
  audioState: FrameAudioState,
  analysis: AudioAnalysisData = audioAnalysis,
  fps = 30,
): readonly number[] => {
  const safeFps = Math.max(1, fps);
  const frame30 = (frame / safeFps) * 30;
  const stepFrames = safeFps / 30;
  const bars: number[] = [];
  const half = (barCount - 1) / 2;

  for (let i = 0; i < barCount; i += 1) {
    const distFromCenter = Math.abs(i - half) / Math.max(1, half);
    const sampleFrame = frame + ((i % 5) - 2) * stepFrames;
    const neighbor = getEnergyAt(sampleFrame, analysis, safeFps);

    const lowWeight = Math.max(0, 1 - distFromCenter * 1.15);
    const midWeight = Math.max(0, 1 - Math.abs(distFromCenter - 0.45) * 1.9);
    const highWeight = clamp01(distFromCenter);

    const harmonicWave =
      0.5 +
      0.5 *
        Math.sin(
          frame30 * (0.24 + i * 0.015) + i * 0.85 + audioState.beatPulse * 1.8,
        );

    const rawLevel =
      lowWeight * (audioState.subBass * 0.55 + audioState.bass * 0.45) +
      midWeight * (audioState.vocal * 0.72 + neighbor.rms * 0.28) +
      highWeight * (audioState.rms * 0.52 + audioState.onsetPulse * 0.38);

    const modulated =
      rawLevel * (0.72 + 0.34 * harmonicWave) + audioState.beatPulse * 0.16;

    bars.push(clamp01(Math.max(0.08, Math.pow(modulated, 0.78))));
  }

  return bars;
};
