import { z } from "zod";

export const AppUiStatSchema = z.object({
  label: z.string(),
  value: z.number(),
  suffix: z.string(),
});

export const AppUiShowcaseSchema = z.object({
  appName: z.string(),
  tagline: z.string(),
  ctaText: z.string(),
  accentColor: z.string(),
  secondaryColor: z.string(),
  stats: z.array(AppUiStatSchema).min(1).max(4),
  referenceImageFile: z.string(),
});

export type AppUiShowcaseProps = z.infer<typeof AppUiShowcaseSchema>;
export type AppUiStat = z.infer<typeof AppUiStatSchema>;
