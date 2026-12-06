import {
  audioAnalysis,
  getTotalFramesForFps,
} from "../utils/audio-math";
import type { AudioAnalysisData, PhraseEntry } from "../types/coding-lyrics";

export type TokenRole = "keyword" | "fn" | "ident" | "punct" | "comment";

export type CodeToken = {
  readonly text: string;
  readonly role: TokenRole;
};

export type PhraseSegment = {
  readonly startFrame: number;
  readonly endFrame: number;
  readonly charStart: number;
  readonly charEnd: number;
};

export type CodeLineSpec = {
  readonly lineNumber: number;
  readonly kind: "setup" | "lyric" | "outro";
  readonly hudTag: string;
  readonly prefixTokens: readonly CodeToken[];
  readonly lyricText: string;
  readonly suffixText: string;
  readonly startFrame: number;
  readonly typeEndFrame: number;
  readonly holdEndFrame: number;
  readonly isEmotionalPeak: boolean;
  readonly subSegments?: readonly PhraseSegment[];
};

const STATEMENT_TEMPLATES: ReadonlyArray<{
  readonly hudTag: string;
  readonly prefixTokens: readonly CodeToken[];
  readonly suffixText: string;
}> = [
  {
    hudTag: "EMIT // VERSE",
    prefixTokens: [
      { text: "await ", role: "keyword" },
      { text: "sync", role: "ident" },
      { text: ".", role: "punct" },
      { text: "emit", role: "fn" },
      { text: "(", role: "punct" },
    ],
    suffixText: ");",
  },
  {
    hudTag: "TIMELINE // LOCK",
    prefixTokens: [
      { text: "timeline", role: "ident" },
      { text: ".", role: "punct" },
      { text: "push", role: "fn" },
      { text: "(", role: "punct" },
    ],
    suffixText: ");",
  },
  {
    hudTag: "STAGE // RENDER",
    prefixTokens: [
      { text: "const ", role: "keyword" },
      { text: "cue", role: "ident" },
      { text: " = ", role: "punct" },
      { text: "renderPhrase", role: "fn" },
      { text: "(", role: "punct" },
    ],
    suffixText: ");",
  },
  {
    hudTag: "SPECTRUM // PULSE",
    prefixTokens: [
      { text: "stage", role: "ident" },
      { text: ".", role: "punct" },
      { text: "highlight", role: "fn" },
      { text: "(", role: "punct" },
    ],
    suffixText: ");",
  },
  {
    hudTag: "MOTION // DROP",
    prefixTokens: [
      { text: "track", role: "ident" },
      { text: ".", role: "punct" },
      { text: "drop", role: "fn" },
      { text: "(", role: "punct" },
    ],
    suffixText: ");",
  },
];

const PEAK_TEMPLATE = {
  hudTag: "PEAK // CLIMAX",
  prefixTokens: [
    { text: "chorus", role: "ident" as const },
    { text: ".", role: "punct" as const },
    { text: "peak", role: "fn" as const },
    { text: "(", role: "punct" as const },
  ],
  suffixText: ");",
};

const isPhrasePeak = (
  phrase: PhraseEntry,
  analysis: AudioAnalysisData = audioAnalysis,
): boolean => {
  const entries = analysis.frameEnergy30fps;
  if (entries.length === 0) {
    return false;
  }
  let windowFrames = 0;
  let peakFrames = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.frame >= phrase.startFrame30 && entry.frame <= phrase.endFrame30) {
      windowFrames += 1;
      if (entry.isPeak) {
        peakFrames += 1;
      }
    }
  }
  return windowFrames > 0 && peakFrames / windowFrames >= 0.3;
};

const toFrameAtFps = (
  sec: number,
  fallbackFrame30: number,
  fps: number,
): number => (fps === 30 ? fallbackFrame30 : Math.round(sec * fps));

const buildPhraseSegments = (
  phrase: PhraseEntry,
  fps: number,
): readonly PhraseSegment[] => {
  const fullText = phrase.text;
  const phraseStart = toFrameAtFps(phrase.startSec, phrase.startFrame30, fps);
  const phraseEnd = toFrameAtFps(phrase.endSec, phrase.endFrame30, fps);
  if (!phrase.subPhrases || phrase.subPhrases.length === 0) {
    return [
      {
        startFrame: phraseStart,
        endFrame: Math.max(phraseStart + 1, phraseEnd),
        charStart: 0,
        charEnd: fullText.length,
      },
    ];
  }

  const segments: PhraseSegment[] = [];
  let cursor = 0;
  const subCount = phrase.subPhrases.length;

  for (let i = 0; i < subCount; i += 1) {
    const sub = phrase.subPhrases[i];
    const isLast = i === subCount - 1;
    const matchIndex = fullText.indexOf(sub.text, cursor);

    let charStart = cursor;
    let charEnd: number;

    if (matchIndex >= 0) {
      charStart = matchIndex;
      charEnd = matchIndex + sub.text.length;
    } else {
      const approxLen = Math.max(1, Math.round(fullText.length / subCount));
      charEnd = isLast
        ? fullText.length
        : Math.min(fullText.length, cursor + approxLen);
    }

    if (isLast) {
      charEnd = fullText.length;
    }

    const subStart = toFrameAtFps(sub.startSec, sub.startFrame30, fps);
    const subEnd = toFrameAtFps(sub.endSec, sub.endFrame30, fps);
    segments.push({
      startFrame: subStart,
      endFrame: Math.max(subStart + 1, subEnd),
      charStart,
      charEnd,
    });
    cursor = charEnd;
  }

  return segments;
};

export const buildCodeLines = (
  analysis: AudioAnalysisData = audioAnalysis,
  fps = 30,
): readonly CodeLineSpec[] => {
  const safeFps = Math.max(1, fps);
  const phrases = analysis.phrases;
  const totalFrames = Math.max(
    Math.round(safeFps),
    getTotalFramesForFps(analysis, safeFps),
  );
  const scaleFrom30 = (frames30: number): number =>
    safeFps === 30 ? frames30 : Math.round((frames30 / 30) * safeFps);

  const setupMinFrames = scaleFrom30(8);
  const defaultFirstStart = scaleFrom30(16);
  const firstPhraseStart =
    phrases.length > 0
      ? toFrameAtFps(phrases[0].startSec, phrases[0].startFrame30, safeFps)
      : defaultFirstStart;
  const firstStart =
    phrases.length > 0
      ? Math.max(setupMinFrames, firstPhraseStart)
      : defaultFirstStart;

  const lines: CodeLineSpec[] = [
    {
      lineNumber: 1,
      kind: "setup",
      hudTag: "INIT // BEAT TIMELINE",
      prefixTokens: [
        { text: "const ", role: "keyword" },
        { text: "sync", role: "ident" },
        { text: " = ", role: "punct" },
        { text: "createBeatTimeline", role: "fn" },
        { text: "(", role: "punct" },
        { text: "track", role: "ident" },
        { text: ");", role: "punct" },
      ],
      lyricText: "",
      suffixText: "",
      startFrame: 0,
      typeEndFrame: Math.min(setupMinFrames, firstStart - 1),
      holdEndFrame: Math.max(setupMinFrames, firstStart - 1),
      isEmotionalPeak: false,
    },
  ];

  let lastHoldEnd = lines[0].holdEndFrame;
  const outroTailMargin = scaleFrom30(18);
  const outroTypeDuration = scaleFrom30(12);

  for (let idx = 0; idx < phrases.length; idx += 1) {
    const phrase = phrases[idx];
    const isPeak = isPhrasePeak(phrase, analysis);
    const template = isPeak
      ? PEAK_TEMPLATE
      : STATEMENT_TEMPLATES[idx % STATEMENT_TEMPLATES.length];

    const phraseStart = toFrameAtFps(
      phrase.startSec,
      phrase.startFrame30,
      safeFps,
    );
    const phraseEnd = toFrameAtFps(phrase.endSec, phrase.endFrame30, safeFps);

    const nextPhrase = idx + 1 < phrases.length ? phrases[idx + 1] : null;
    const isLastPhrase = nextPhrase === null;
    const defaultOutroBudget = Math.max(
      phraseEnd,
      totalFrames - outroTailMargin,
    );
    const nextPhraseStart = nextPhrase
      ? toFrameAtFps(nextPhrase.startSec, nextPhrase.startFrame30, safeFps)
      : totalFrames;
    const holdEnd = isLastPhrase
      ? Math.min(totalFrames - 2, defaultOutroBudget)
      : Math.max(phraseEnd, nextPhraseStart - 1);

    const safeStart = Math.max(0, phraseStart);
    const safeTypeEnd = Math.max(safeStart + 1, phraseEnd);
    const safeHoldEnd = Math.max(safeTypeEnd, holdEnd);

    lines.push({
      lineNumber: lines.length + 1,
      kind: "lyric",
      hudTag: `${template.hudTag} #${idx + 1}`,
      prefixTokens: template.prefixTokens,
      lyricText: phrase.text,
      suffixText: template.suffixText,
      startFrame: safeStart,
      typeEndFrame: safeTypeEnd,
      holdEndFrame: safeHoldEnd,
      isEmotionalPeak: isPeak,
      subSegments: buildPhraseSegments(phrase, safeFps),
    });

    lastHoldEnd = safeHoldEnd;
  }

  const outroStart = Math.min(totalFrames - 1, lastHoldEnd + 1);
  lines.push({
    lineNumber: lines.length + 1,
    kind: "outro",
    hudTag: "STAGE // OUTRO",
    prefixTokens: [
      { text: "renderComplete", role: "fn" },
      { text: "(", role: "punct" },
      { text: "timeline", role: "ident" },
      { text: ");", role: "punct" },
    ],
    lyricText: "",
    suffixText: "",
    startFrame: outroStart,
    typeEndFrame: Math.min(totalFrames - 1, outroStart + outroTypeDuration),
    holdEndFrame: totalFrames - 1,
    isEmotionalPeak: false,
  });

  return lines;
};

export const CODE_LINES: readonly CodeLineSpec[] = buildCodeLines();

export const getActiveLineIndex = (
  frame: number,
  lines: readonly CodeLineSpec[] = CODE_LINES,
): number => {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (frame >= line.startFrame && frame <= line.holdEndFrame) {
      return i;
    }
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (frame >= lines[i].startFrame) {
      return i;
    }
  }
  return 0;
};

export const getRevealedCharCount = (
  line: CodeLineSpec,
  frame: number,
): number => {
  if (line.lyricText.length === 0) {
    return 0;
  }
  if (frame < line.startFrame) {
    return 0;
  }
  if (frame >= line.typeEndFrame) {
    return line.lyricText.length;
  }

  if (line.subSegments && line.subSegments.length > 0) {
    let chars = 0;
    for (let i = 0; i < line.subSegments.length; i += 1) {
      const seg = line.subSegments[i];
      if (frame < seg.startFrame) {
        return chars;
      }
      if (frame >= seg.endFrame) {
        chars = seg.charEnd;
        continue;
      }
      const span = Math.max(1, seg.endFrame - seg.startFrame);
      const progress = Math.max(0, Math.min(1, (frame - seg.startFrame) / span));
      return (
        seg.charStart + Math.floor((seg.charEnd - seg.charStart) * progress)
      );
    }
    return chars;
  }

  const span = Math.max(1, line.typeEndFrame - line.startFrame);
  const progress = Math.max(0, Math.min(1, (frame - line.startFrame) / span));
  return Math.floor(line.lyricText.length * progress);
};

export const isLineActivelyTyping = (
  line: CodeLineSpec,
  frame: number,
): boolean => {
  if (line.lyricText.length === 0) {
    return frame >= line.startFrame && frame <= line.typeEndFrame;
  }
  return frame >= line.startFrame && frame < line.typeEndFrame;
};
