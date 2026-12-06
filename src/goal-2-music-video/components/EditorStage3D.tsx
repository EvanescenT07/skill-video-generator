import React from "react";
import { Easing, interpolate, spring } from "remotion";
import {
  CODE_LINES,
  getActiveLineIndex,
  getRevealedCharCount,
  isLineActivelyTyping,
  type CodeLineSpec,
} from "../data/lyric-code-script";
import type { FrameAudioState } from "../utils/audio-math";

type EditorStage3DProps = {
  readonly frame: number;
  readonly fps: number;
  readonly fileName: string;
  readonly bpm: number;
  readonly audioState: FrameAudioState;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly accentCyan: string;
  readonly peakCrimson: string;
  readonly cameraIntensity: number;
  readonly glowIntensity: number;
  readonly monoFont: string;
  readonly sansFont: string;
  readonly codeLines?: readonly CodeLineSpec[];
};

const ROLE_COLORS: Record<
  CodeLineSpec["prefixTokens"][number]["role"],
  string
> = {
  keyword: "#c084fc",
  fn: "#38bdf8",
  ident: "#e2e8f0",
  punct: "#94a3b8",
  comment: "#64748b",
};

const estimateLineHeightPx = (line: CodeLineSpec): number => {
  const prefixLen = line.prefixTokens.reduce(
    (sum, tok) => sum + tok.text.length,
    0,
  );
  const bodyLen =
    line.lyricText.length > 0
      ? line.lyricText.length + 2 + line.suffixText.length
      : 0;
  const totalChars = prefixLen + bodyLen;
  const wrappedRows = Math.max(1, Math.ceil(totalChars / 32));
  return 20 + wrappedRows * 32 + 14;
};

const cumulativeY = (
  idx: number,
  lineHeights: readonly number[],
): number => {
  let total = 0;
  for (let i = 0; i < idx; i += 1) {
    total += lineHeights[i] ?? 76;
  }
  return Math.max(0, total - 210);
};

const renderCaret = (
  frame30: number,
  isTyping: boolean,
  color: string,
): React.ReactNode => {
  const blink = isTyping ? 1 : Math.sin(frame30 * 0.35) > -0.15 ? 1 : 0.18;
  return (
    <span
      style={{
        display: "inline-block",
        width: 3,
        height: "1.08em",
        verticalAlign: "-0.14em",
        marginLeft: 3,
        borderRadius: 2,
        backgroundColor: color,
        boxShadow: `0 0 12px ${color}, 0 0 24px ${color}`,
        opacity: blink,
      }}
    />
  );
};

export const EditorStage3D: React.FC<EditorStage3DProps> = ({
  frame,
  fps,
  fileName,
  bpm,
  audioState,
  accentPrimary,
  accentSecondary,
  accentCyan,
  peakCrimson,
  cameraIntensity,
  glowIntensity,
  monoFont,
  sansFont,
  codeLines = CODE_LINES,
}) => {
  const safeFps = Math.max(1, fps);
  const frame30 = (frame / safeFps) * 30;
  const lineHeights = React.useMemo(
    () => codeLines.map(estimateLineHeightPx),
    [codeLines],
  );
  const activeIndex = getActiveLineIndex(frame, codeLines);
  const activeLine = codeLines[activeIndex] ?? codeLines[0];
  const isPeak = activeLine.isEmotionalPeak;
  const activeAccent = isPeak ? peakCrimson : accentPrimary;

  const introScale = spring({
    frame,
    fps: safeFps,
    config: { damping: 18, stiffness: 120 },
  });

  const driftX =
    Math.sin(frame30 * 0.024) * 3.8 * cameraIntensity +
    (isPeak ? Math.sin(frame30 * 0.16) * 0.9 * cameraIntensity : 0);
  const driftY = Math.cos(frame30 * 0.019) * 5.2 * cameraIntensity;
  const driftZ = Math.sin(frame30 * 0.014) * 1.1 * cameraIntensity;
  const beatScale =
    1 +
    (audioState.beatPulse * 0.018 +
      (audioState.isPeak ? 0.012 : 0) +
      audioState.downbeatPulse * 0.01) *
      cameraIntensity;
  const cardScale = interpolate(introScale, [0, 1], [0.92, 1]) * beatScale;

  const scrollTargetPx = cumulativeY(activeIndex, lineHeights);
  const prevIndex = Math.max(0, activeIndex - 1);
  const prevScrollPx = cumulativeY(prevIndex, lineHeights);
  const lineElapsed30 = Math.max(
    0,
    ((frame - activeLine.startFrame) / safeFps) * 30,
  );
  const scrollTransition = interpolate(lineElapsed30, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const editorScrollY =
    prevScrollPx + (scrollTargetPx - prevScrollPx) * scrollTransition;

  const activeChars = getRevealedCharCount(activeLine, frame);
  const activeVisibleLyric = activeLine.lyricText.slice(0, activeChars);
  const activeTyping = isLineActivelyTyping(activeLine, frame);
  const heroLyricRatio =
    activeLine.lyricText.length > 0
      ? activeChars / activeLine.lyricText.length
      : 1;

  const underlineReveal = isPeak
    ? interpolate(lineElapsed30, [6, 36], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 94,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 24,
      }}
    >
      {/* 3D Tilted Code Editor Window */}
      <div
        style={{
          width: 848,
          height: 690,
          borderRadius: 24,
          background:
            "linear-gradient(165deg, rgba(16, 20, 36, 0.94) 0%, rgba(8, 10, 19, 0.96) 100%)",
          border: `1.5px solid ${
            isPeak ? `${peakCrimson}77` : `${accentSecondary}55`
          }`,
          boxShadow: `0 28px 90px rgba(0, 0, 0, 0.78), 0 0 ${
            36 + audioState.beatPulse * 38 * glowIntensity
          }px ${activeAccent}38, inset 0 1px 0 rgba(255,255,255,0.1)`,
          transform: `perspective(1400px) rotateX(${driftX.toFixed(2)}deg) rotateY(${driftY.toFixed(2)}deg) rotateZ(${driftZ.toFixed(2)}deg) scale(${cardScale.toFixed(4)})`,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Editor Chrome Bar */}
        <div
          style={{
            height: 58,
            paddingLeft: 22,
            paddingRight: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(148, 163, 184, 0.14)",
            backgroundColor: "rgba(5, 7, 14, 0.72)",
            fontFamily: sansFont,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  backgroundColor: "#fb7185",
                  opacity: 0.85,
                }}
              />
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  backgroundColor: "#fbbf24",
                  opacity: 0.75,
                }}
              />
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  backgroundColor: "#34d399",
                  opacity: 0.75,
                }}
              />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  fontSize: 15,
                  color: "#64748b",
                  fontFamily: monoFont,
                }}
              >
                timeline.ts
              </div>
              <div
                style={{
                  padding: "7px 14px",
                  borderRadius: 8,
                  backgroundColor: "rgba(30, 41, 59, 0.72)",
                  borderTop: `2px solid ${activeAccent}`,
                  color: "#f8fafc",
                  fontSize: 16,
                  fontWeight: 700,
                  fontFamily: monoFont,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  boxShadow: `0 0 18px ${activeAccent}33`,
                }}
              >
                <span style={{ color: accentCyan, fontSize: 13 }}>TS</span>
                <span>{fileName}</span>
              </div>
              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  fontSize: 15,
                  color:
                    activeIndex === codeLines.length - 1
                      ? accentCyan
                      : "#475569",
                  fontFamily: monoFont,
                }}
              >
                render.ts
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 12px",
              borderRadius: 999,
              backgroundColor: "rgba(15, 23, 42, 0.88)",
              border: `1px solid ${activeAccent}55`,
              fontSize: 14,
              fontWeight: 600,
              color: "#e2e8f0",
              fontFamily: monoFont,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: activeAccent,
                boxShadow: `0 0 ${8 + audioState.beatPulse * 12}px ${activeAccent}`,
                transform: `scale(${1 + audioState.beatPulse * 0.45})`,
              }}
            />
            <span>{bpm.toFixed(1)} BPM</span>
          </div>
        </div>

        {/* Code Lines Viewport */}
        <div
          style={{
            position: "relative",
            flex: 1,
            padding: "24px 26px",
            overflow: "hidden",
            fontFamily: monoFont,
          }}
        >
          <div
            style={{
              transform: `translateY(${-editorScrollY}px)`,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {codeLines.map((line, index) => {
              const isFuture = frame < line.startFrame;
              const isActive = index === activeIndex;
              const isPast = index < activeIndex;
              const chars = getRevealedCharCount(line, frame);
              const visibleLyric =
                line.lyricText.length > 0 ? line.lyricText.slice(0, chars) : "";
              const typing = isLineActivelyTyping(line, frame);

              const rowOpacity = isFuture
                ? 0.14
                : isActive
                  ? 1
                  : isPast
                    ? 0.44
                    : 0.7;

              const rowGlow = isActive
                ? line.isEmotionalPeak
                  ? `0 0 22px ${peakCrimson}44`
                  : `0 0 18px ${accentPrimary}2e`
                : "none";

              return (
                <div
                  key={line.lineNumber}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 16,
                    padding: "10px 14px",
                    borderRadius: 12,
                    opacity: rowOpacity,
                    backgroundColor: isActive
                      ? line.isEmotionalPeak
                        ? "rgba(255, 46, 99, 0.14)"
                        : "rgba(139, 92, 246, 0.13)"
                      : "transparent",
                    borderLeft: isActive
                      ? `3px solid ${
                          line.isEmotionalPeak ? peakCrimson : accentPrimary
                        }`
                      : "3px solid transparent",
                    boxShadow: rowGlow,
                  }}
                >
                  <span
                    style={{
                      minWidth: 34,
                      fontSize: 19,
                      lineHeight: 1.45,
                      fontWeight: isActive ? 700 : 500,
                      color: isActive
                        ? line.isEmotionalPeak
                          ? peakCrimson
                          : accentCyan
                        : "#475569",
                      fontVariantNumeric: "tabular-nums",
                      userSelect: "none",
                    }}
                  >
                    {line.lineNumber}
                  </span>

                  <div
                    style={{
                      flex: 1,
                      fontSize: 22,
                      lineHeight: 1.45,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {line.prefixTokens.map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{
                          color: ROLE_COLORS[tok.role],
                          fontWeight: tok.role === "keyword" ? 600 : 500,
                        }}
                      >
                        {tok.text}
                      </span>
                    ))}

                    {line.lyricText.length > 0 && !isFuture ? (
                      <>
                        <span
                          style={{
                            color: line.isEmotionalPeak ? "#ff85a8" : "#f8fafc",
                            fontWeight: isActive ? 700 : 500,
                            textShadow: isActive
                              ? line.isEmotionalPeak
                                ? `0 0 18px ${peakCrimson}aa`
                                : `0 0 14px ${accentPrimary}66`
                              : "none",
                          }}
                        >
                          &quot;{visibleLyric}
                          {chars >= line.lyricText.length ? '"' : ""}
                        </span>
                        {isActive && typing
                          ? renderCaret(
                              frame30,
                              true,
                              line.isEmotionalPeak ? peakCrimson : accentCyan,
                            )
                          : null}
                        {chars >= line.lyricText.length ? (
                          <span style={{ color: ROLE_COLORS.punct }}>
                            {line.suffixText}
                          </span>
                        ) : null}
                      </>
                    ) : null}

                    {line.lyricText.length === 0 && isActive
                      ? renderCaret(frame30, typing, accentCyan)
                      : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: 44,
              background:
                "linear-gradient(to bottom, rgba(11, 14, 26, 0.98) 0%, rgba(11, 14, 26, 0) 100%)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 54,
              background:
                "linear-gradient(to bottom, transparent, rgba(8, 10, 19, 0.96))",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>

      {/* Hero 3D Active Lyric Lens */}
      <div
        style={{
          position: "relative",
          width: 860,
          minHeight: 270,
          padding: "24px 32px",
          borderRadius: 22,
          background: isPeak
            ? "linear-gradient(155deg, rgba(44, 10, 26, 0.72) 0%, rgba(12, 8, 20, 0.86) 100%)"
            : "linear-gradient(155deg, rgba(24, 16, 44, 0.68) 0%, rgba(9, 11, 22, 0.84) 100%)",
          border: `1px solid ${activeAccent}66`,
          boxShadow: `0 18px 60px rgba(0,0,0,0.7), 0 0 ${
            28 + audioState.beatPulse * 44 * glowIntensity
          }px ${activeAccent}44`,
          transform: `perspective(1200px) rotateX(${(driftX * 0.55).toFixed(2)}deg) rotateY(${(-driftY * 0.5).toFixed(2)}deg) scale(${(1 + audioState.beatPulse * 0.025 * cameraIntensity).toFixed(4)})`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        {(
          [
            { top: 10, left: 10, bt: 2, bl: 2, br: 0, bb: 0 },
            { top: 10, right: 10, bt: 2, br: 2, bl: 0, bb: 0 },
            { bottom: 10, left: 10, bb: 2, bl: 2, bt: 0, br: 0 },
            { bottom: 10, right: 10, bb: 2, br: 2, bt: 0, bl: 0 },
          ] as const
        ).map((c, idx) => (
          <div
            key={idx}
            style={{
              position: "absolute",
              width: 18,
              height: 18,
              ...("top" in c ? { top: c.top } : {}),
              ...("bottom" in c ? { bottom: c.bottom } : {}),
              ...("left" in c ? { left: c.left } : {}),
              ...("right" in c ? { right: c.right } : {}),
              borderTop: c.bt ? `${c.bt}px solid ${activeAccent}` : undefined,
              borderBottom: c.bb ? `${c.bb}px solid ${activeAccent}` : undefined,
              borderLeft: c.bl ? `${c.bl}px solid ${activeAccent}` : undefined,
              borderRight: c.br ? `${c.br}px solid ${activeAccent}` : undefined,
              opacity: 0.72 + audioState.beatPulse * 0.28,
            }}
          />
        ))}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
            fontFamily: monoFont,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                backgroundColor: `${activeAccent}2e`,
                border: `1px solid ${activeAccent}88`,
                color: isPeak ? "#ff9dbb" : accentCyan,
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              LN {activeLine.lineNumber}
            </span>
            <span
              style={{
                color: isPeak ? peakCrimson : "#c4b5fd",
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "0.08em",
              }}
            >
              {activeLine.hudTag}
            </span>
          </div>

          <span
            style={{
              fontSize: 14,
              color: "#94a3b8",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {Math.round(heroLyricRatio * 100)}% SYNCED
          </span>
        </div>

        <div
          style={{
            position: "relative",
            fontFamily: monoFont,
            fontSize: activeLine.kind === "lyric" ? 34 : 30,
            lineHeight: 1.32,
            fontWeight: 700,
            color: isPeak ? "#ffe4ec" : "#ffffff",
            textShadow: isPeak
              ? `-2px 0 ${accentCyan}55, 2px 0 ${peakCrimson}aa, 0 0 ${
                  24 + audioState.beatPulse * 24
                }px ${peakCrimson}cc`
              : `-1.5px 0 ${accentCyan}55, 1.5px 0 ${accentPrimary}88, 0 0 ${
                  20 + audioState.beatPulse * 22
                }px ${accentSecondary}aa`,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {activeLine.kind === "lyric" ? (
            <>
              <span style={{ color: activeAccent }}>&quot;</span>
              <span>{activeVisibleLyric}</span>
              {activeChars >= activeLine.lyricText.length ? (
                <span style={{ color: activeAccent }}>&quot;</span>
              ) : null}
              {renderCaret(frame30, activeTyping, isPeak ? peakCrimson : accentCyan)}
            </>
          ) : (
            <>
              <span>
                {activeLine.prefixTokens.map((tok) => tok.text).join("")}
              </span>
              {renderCaret(frame30, activeTyping, accentCyan)}
            </>
          )}
        </div>

        {isPeak ? (
          <svg
            width="100%"
            height="14"
            viewBox="0 0 780 14"
            preserveAspectRatio="none"
            style={{ marginTop: 8, overflow: "visible" }}
          >
            <path
              d="M 0 7 Q 18 1, 36 7 T 72 7 T 108 7 T 144 7 T 180 7 T 216 7 T 252 7 T 288 7 T 324 7 T 360 7 T 396 7 T 432 7 T 468 7 T 504 7 T 540 7 T 576 7 T 612 7 T 648 7 T 684 7 T 720 7 T 756 7 T 780 7"
              fill="none"
              stroke={peakCrimson}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="900"
              strokeDashoffset={900 * (1 - underlineReveal)}
            />
          </svg>
        ) : null}

        <div
          style={{
            marginTop: 10,
            maxHeight: 38,
            overflow: "hidden",
            transform: "scaleY(-1)",
            opacity: 0.22 + audioState.beatPulse * 0.1,
            fontFamily: monoFont,
            fontSize: activeLine.kind === "lyric" ? 30 : 26,
            lineHeight: 1.2,
            fontWeight: 700,
            color: isPeak ? peakCrimson : accentSecondary,
            filter: "blur(2px)",
            maskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0))",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.85), rgba(0,0,0,0))",
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
          }}
        >
          {activeLine.kind === "lyric"
            ? `"${activeVisibleLyric}"`
            : activeLine.prefixTokens.map((tok) => tok.text).join("")}
        </div>
      </div>
    </div>
  );
};
