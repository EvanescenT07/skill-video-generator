import { z } from "zod";

export const CodingLyricsSchema = z.object({
  trackTitle: z.string(),
  fileName: z.string(),
  bpm: z.number(),
  accentPrimary: z.string(),
  accentSecondary: z.string(),
  accentCyan: z.string(),
  peakCrimson: z.string(),
  cameraIntensity: z.number().min(0).max(2),
  glowIntensity: z.number().min(0).max(2),
  audioFile: z.string(),
});

export type CodingLyricsProps = z.infer<typeof CodingLyricsSchema>;

export type BeatEntry = {
  readonly sec: number;
  readonly frame30: number;
  readonly frame60: number;
  readonly strength: number;
  readonly beatInBar: number;
  readonly isDownbeat: boolean;
};

export type OnsetEntry = {
  readonly sec: number;
  readonly frame30: number;
  readonly frame60: number;
  readonly strength: number;
};

export type FrameEnergyEntry = {
  readonly frame: number;
  readonly sec: number;
  readonly rms: number;
  readonly bass: number;
  readonly subBass: number;
  readonly vocal: number;
  readonly isPeak: boolean;
};

export type SubPhraseEntry = {
  readonly startSec: number;
  readonly endSec: number;
  readonly startFrame30: number;
  readonly endFrame30: number;
  readonly text: string;
};

export type PhraseEntry = {
  readonly startSec: number;
  readonly endSec: number;
  readonly startFrame30: number;
  readonly endFrame30: number;
  readonly startFrame60: number;
  readonly endFrame60: number;
  readonly text: string;
  readonly subPhrases?: readonly SubPhraseEntry[];
};

export type AudioAnalysisData = {
  readonly sourceFile: string;
  readonly durationSec: number;
  readonly totalFrames30: number;
  readonly totalFrames60?: number;
  readonly totalFrames120?: number;
  readonly totalFrames?: number;
  readonly fps?: number;
  readonly bpm: number;
  readonly beats: readonly BeatEntry[];
  readonly onsets: readonly OnsetEntry[];
  readonly frameEnergy30fps: readonly FrameEnergyEntry[];
  readonly frameEnergy?: readonly FrameEnergyEntry[];
  readonly phrases: readonly PhraseEntry[];
};
