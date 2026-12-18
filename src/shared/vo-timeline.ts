import { z } from "zod";

export const VoTimingSourceSchema = z.enum([
  "native_word",
  "phoneme_grouped",
  "char_alignment",
  "proportional_fallback",
  "dry_run",
]);

export const CaptionItemSchema = z.object({
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  timestampMs: z.number().nullable(),
  confidence: z.number().nullable(),
  pageBreakAfter: z.boolean().optional(),
});

export const VoBeatTimelineSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  text: z.string(),
  startSec: z.number().nonnegative(),
  endSec: z.number().nonnegative(),
  durationSec: z.number().nonnegative(),
  startFrame30: z.number().int().nonnegative(),
  endFrame30: z.number().int().nonnegative(),
  actionSec: z.number().nonnegative(),
  secondarySec: z.number().nonnegative(),
  primarySfx: z.string().nullable(),
  secondarySfx: z.string().nullable(),
  timingSource: VoTimingSourceSchema,
});

export const VoTimelineSchema = z.object({
  schemaVersion: z.number().int().positive(),
  slug: z.string().min(1),
  provider: z.string().min(1),
  executionMode: z.string().min(1),
  voice: z.string().min(1),
  lang: z.string().min(1),
  fps: z.number().positive(),
  durationSec: z.number().nonnegative(),
  totalFrames30: z.number().int().positive(),
  totalFrames60: z.number().int().positive(),
  totalFrames120: z.number().int().positive(),
  cacheHash: z.string().min(1),
  audioFile: z.string().min(1),
  beats: z.array(VoBeatTimelineSchema).min(1),
});

export type VoTimingSource = z.infer<typeof VoTimingSourceSchema>;
export type CaptionItem = z.infer<typeof CaptionItemSchema>;
export type VoBeatTimeline = z.infer<typeof VoBeatTimelineSchema>;
export type VoTimeline = z.infer<typeof VoTimelineSchema>;

/**
 * Compute deterministic total frame count for a target FPS from a VO timeline.
 */
export const getVoTotalFrames = (timeline: VoTimeline, fps: number): number => {
  const safeFps = Math.max(1, fps);
  if (safeFps === 30 && timeline.totalFrames30 > 0) {
    return timeline.totalFrames30;
  }
  if (safeFps === 60 && timeline.totalFrames60 > 0) {
    return timeline.totalFrames60;
  }
  if (safeFps === 120 && timeline.totalFrames120 > 0) {
    return timeline.totalFrames120;
  }
  if (Number.isFinite(timeline.durationSec) && timeline.durationSec > 0) {
    return Math.max(1, Math.round(timeline.durationSec * safeFps));
  }
  return Math.max(1, Math.round(timeline.totalFrames30 * (safeFps / 30)));
};

/**
 * Return the active VO beat covering the given frame at `fps`, or null if outside all beats.
 */
export const getActiveVoBeat = (
  frame: number,
  timeline: VoTimeline,
  fps: number,
): VoBeatTimeline | null => {
  if (frame < 0 || timeline.beats.length === 0) {
    return null;
  }
  const safeFps = Math.max(1, fps);
  const sec = frame / safeFps;

  for (let i = 0; i < timeline.beats.length; i += 1) {
    const beat = timeline.beats[i];
    if (sec >= beat.startSec && sec < beat.endSec) {
      return beat;
    }
  }
  return null;
};

/**
 * Compute clamped [0, 1] normalized progress within a single VO beat.
 */
export const getBeatLocalProgress = (
  frame: number,
  beat: VoBeatTimeline,
  fps: number,
): number => {
  const safeFps = Math.max(1, fps);
  const sec = frame / safeFps;
  const span = Math.max(1e-4, beat.endSec - beat.startSec);
  const raw = (sec - beat.startSec) / span;
  return Math.max(0, Math.min(1, raw));
};
