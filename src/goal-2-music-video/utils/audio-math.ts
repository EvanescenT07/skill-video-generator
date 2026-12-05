import rawAnalysis from "../data/audio-analysis.json";
import type { AudioAnalysisData, FrameEnergyEntry } from "../types/coding-lyrics";

export const audioAnalysis = rawAnalysis as AudioAnalysisData;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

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

const getEnergyAt = (
  frame: number,
  analysis: AudioAnalysisData = audioAnalysis,
): FrameEnergyEntry => {
  const entries = analysis.frameEnergy30fps;
  if (entries.length === 0) {
    return EMPTY_ENERGY;
  }
  const clamped = Math.max(0, Math.min(entries.length - 1, Math.round(frame)));
  return entries[clamped];
};

const getSmoothedMetric = (
  frame: number,
  key: "rms" | "bass" | "subBass" | "vocal",
  analysis: AudioAnalysisData = audioAnalysis,
): number => {
  let sum = 0;
  for (let i = 0; i < SMOOTH_WEIGHTS.length; i += 1) {
    const offset = i - 2;
    const entry = getEnergyAt(frame + offset, analysis);
    sum += entry[key] * SMOOTH_WEIGHTS[i];
  }
  return clamp01(Math.pow(sum, 0.68));
};

const getLatestPulse = (
  frame: number,
  events: ReadonlyArray<{ readonly frame30: number; readonly strength: number }>,
  decayRate: number,
): number => {
  let activePulse = 0;
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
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
  }
  return clamp01(activePulse);
};

export const getFrameAudioState = (
  frame: number,
  analysis: AudioAnalysisData = audioAnalysis,
): FrameAudioState => {
  const raw = getEnergyAt(frame, analysis);
  const rms = getSmoothedMetric(frame, "rms", analysis);
  const bass = getSmoothedMetric(frame, "bass", analysis);
  const subBass = getSmoothedMetric(frame, "subBass", analysis);
  const vocal = getSmoothedMetric(frame, "vocal", analysis);

  const beatPulse = getLatestPulse(frame, analysis.beats, 0.28);
  const downbeats = analysis.beats.filter((beat) => beat.isDownbeat);
  const downbeatPulse = getLatestPulse(frame, downbeats, 0.2);
  const onsetPulse = getLatestPulse(frame, analysis.onsets, 0.34);

  let beatInBar = 1;
  let downbeatCount = 0;
  for (let i = 0; i < analysis.beats.length; i += 1) {
    const beat = analysis.beats[i];
    if (beat.frame30 > frame) {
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
): readonly number[] => {
  const bars: number[] = [];
  const half = (barCount - 1) / 2;

  for (let i = 0; i < barCount; i += 1) {
    const distFromCenter = Math.abs(i - half) / Math.max(1, half);
    const sampleFrame = frame + (i % 5) - 2;
    const neighbor = getEnergyAt(sampleFrame, analysis);

    const lowWeight = Math.max(0, 1 - distFromCenter * 1.15);
    const midWeight = Math.max(0, 1 - Math.abs(distFromCenter - 0.45) * 1.9);
    const highWeight = clamp01(distFromCenter);

    const harmonicWave =
      0.5 +
      0.5 *
        Math.sin(
          frame * (0.24 + i * 0.015) + i * 0.85 + audioState.beatPulse * 1.8,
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
