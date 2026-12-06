import React from "react";
import {
  CODE_LINES,
  getActiveLineIndex,
  type CodeLineSpec,
} from "../data/lyric-code-script";
import type { AudioAnalysisData } from "../types/coding-lyrics";
import {
  audioAnalysis,
  getSpectrumBars,
  type FrameAudioState,
} from "../utils/audio-math";

type HudAndSpectrumProps = {
  readonly frame: number;
  readonly fps: number;
  readonly durationInFrames: number;
  readonly trackTitle: string;
  readonly audioState: FrameAudioState;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly accentCyan: string;
  readonly peakCrimson: string;
  readonly glowIntensity: number;
  readonly monoFont: string;
  readonly sansFont: string;
  readonly analysisData?: AudioAnalysisData;
  readonly codeLines?: readonly CodeLineSpec[];
};

const formatMmSs = (totalSec: number): string => {
  const safeSec = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export const HudAndSpectrum: React.FC<HudAndSpectrumProps> = ({
  frame,
  fps,
  durationInFrames,
  trackTitle,
  audioState,
  accentPrimary,
  accentSecondary,
  accentCyan,
  peakCrimson,
  glowIntensity,
  monoFont,
  sansFont,
  analysisData = audioAnalysis,
  codeLines = CODE_LINES,
}) => {
  const activeIndex = getActiveLineIndex(frame, codeLines);
  const activeLine = codeLines[activeIndex] ?? codeLines[0];
  const isPeak = activeLine.isEmotionalPeak;
  const activeAccent = isPeak ? peakCrimson : accentPrimary;

  const phraseCount = Math.max(1, analysisData.phrases.length);
  const lyricNumber = codeLines.slice(0, activeIndex + 1).filter(
    (line) => line.kind === "lyric",
  ).length;

  const progressPct = Math.min(
    100,
    (frame / Math.max(1, durationInFrames - 1)) * 100,
  );
  const totalSec = durationInFrames / Math.max(1, fps);
  const spectrumBars = getSpectrumBars(frame, 32, audioState, analysisData, fps);

  const phaseLabel =
    activeLine.kind === "outro"
      ? "// outro"
      : activeLine.kind === "setup"
        ? "// init timeline"
        : `// phrase ${Math.max(1, lyricNumber)} of ${phraseCount}`;

  return (
    <>
      {/* Top HUD Bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 74,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingLeft: 18,
          paddingRight: 18,
          borderRadius: 18,
          backgroundColor: "rgba(9, 12, 24, 0.78)",
          border: `1px solid ${activeAccent}44`,
          boxShadow: `0 10px 34px rgba(0,0,0,0.45), 0 0 ${
            18 + audioState.beatPulse * 20 * glowIntensity
          }px ${activeAccent}28`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: activeAccent,
              boxShadow: `0 0 ${10 + audioState.beatPulse * 14}px ${activeAccent}`,
              transform: `scale(${1 + audioState.beatPulse * 0.35})`,
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span
              style={{
                fontFamily: sansFont,
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "#f8fafc",
              }}
            >
              {trackTitle}
            </span>
            <span
              style={{
                fontFamily: monoFont,
                fontSize: 12,
                color: accentCyan,
                letterSpacing: "0.1em",
              }}
            >
              SYNC // BEAT LOCKED
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontFamily: monoFont,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {[1, 2, 3, 4].map((beatNum) => {
              const lit = beatNum === audioState.beatInBar;
              return (
                <span
                  key={beatNum}
                  style={{
                    width: lit ? 14 : 9,
                    height: 9,
                    borderRadius: 999,
                    backgroundColor: lit
                      ? beatNum === 1
                        ? activeAccent
                        : accentCyan
                      : "rgba(148, 163, 184, 0.28)",
                    boxShadow: lit ? `0 0 12px ${activeAccent}` : "none",
                  }}
                />
              );
            })}
          </div>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              backgroundColor: "rgba(30, 41, 59, 0.72)",
              border: `1px solid ${accentSecondary}55`,
              color: "#e2e8f0",
              fontSize: 14,
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            BAR {String(audioState.currentBar).padStart(2, "0")}
          </span>
        </div>
      </div>

      {/* Bottom Spectrum & Timeline Footer */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "16px 22px 18px",
          borderRadius: 20,
          backgroundColor: "rgba(9, 11, 22, 0.84)",
          border: `1px solid ${activeAccent}44`,
          boxShadow: `0 14px 44px rgba(0, 0, 0, 0.65), 0 0 ${
            20 + audioState.beatPulse * 24 * glowIntensity
          }px ${activeAccent}26`,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: monoFont,
            fontSize: 13,
            color: "#94a3b8",
          }}
        >
          <span
            style={{
              color: isPeak ? peakCrimson : accentCyan,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            SPECTRUM // 32-BAND REACTIVE
          </span>
          <div
            style={{
              display: "flex",
              gap: 16,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <span>RMS {Math.round(audioState.rms * 100)}%</span>
            <span>BASS {Math.round(audioState.bass * 100)}%</span>
            <span>VOCAL {Math.round(audioState.vocal * 100)}%</span>
          </div>
        </div>

        {/* 32-Bar Visualizer */}
        <div
          style={{
            height: 76,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 6,
            paddingLeft: 4,
            paddingRight: 4,
          }}
        >
          {spectrumBars.map((level, idx) => {
            const centerDist = Math.abs(idx - 15.5) / 15.5;
            const barColor =
              centerDist < 0.35
                ? activeAccent
                : centerDist < 0.72
                  ? accentSecondary
                  : accentCyan;
            const heightPx = Math.max(8, Math.round(level * 74));

            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: heightPx,
                  borderRadius: 999,
                  background: `linear-gradient(to top, ${barColor}aa, ${barColor})`,
                  boxShadow:
                    level > 0.55 ? `0 0 12px ${barColor}88` : "none",
                }}
              />
            );
          })}
        </div>

        {/* Playback Progress Track */}
        <div
          style={{
            height: 5,
            borderRadius: 999,
            backgroundColor: "rgba(148, 163, 184, 0.16)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progressPct.toFixed(2)}%`,
              height: "100%",
              borderRadius: 999,
              background: `linear-gradient(90deg, ${accentSecondary}, ${activeAccent}, ${accentCyan})`,
              boxShadow: `0 0 10px ${activeAccent}`,
            }}
          />
        </div>

        {/* Footer Phrase & Time Span */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: monoFont,
            fontSize: 14,
            color: "#cbd5e1",
          }}
        >
          <span style={{ color: isPeak ? "#ff9dbb" : "#94a3b8" }}>
            {phaseLabel}
          </span>
          <span style={{ fontVariantNumeric: "tabular-nums" }}>
            00:00 → {formatMmSs(totalSec)} ({Math.round(progressPct)}%)
          </span>
        </div>
      </div>
    </>
  );
};
