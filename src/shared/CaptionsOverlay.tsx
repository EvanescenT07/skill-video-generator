import React from "react";
import {
  createTikTokStyleCaptions,
  type Caption,
  type TikTokPage,
} from "@remotion/captions";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { getSafeAreaForDimensions } from "./safe-area";
import type { VideoStylePreset } from "./styles/types";

export type CaptionsOverlayProps = {
  readonly captions: readonly Caption[];
  readonly combineTokensWithinMilliseconds?: number;
  readonly breakOnSilenceAfterMilliseconds?: number;
  readonly placement?: "bottom" | "center" | "top";
  readonly insetY?: number;
  readonly fontFamily?: string;
  readonly fontSize?: number;
  readonly activeColor?: string;
  readonly inactiveColor?: string;
  readonly backgroundColor?: string;
  readonly preset?: VideoStylePreset;
  readonly maxWidth?: number;
};

const findActivePage = (
  pages: readonly TikTokPage[],
  currentTimeMs: number,
): TikTokPage | null => {
  let matched: TikTokPage | null = null;
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    if (
      currentTimeMs >= page.startMs &&
      currentTimeMs < page.startMs + page.durationMs
    ) {
      matched = page;
    }
  }
  return matched;
};

/**
 * Deterministic word-by-word caption overlay built on `@remotion/captions`.
 * Constrains layout strictly inside safe-area bounds for 9:16, 16:9, and 1:1 canvases.
 */
export const CaptionsOverlay: React.FC<CaptionsOverlayProps> = ({
  captions,
  combineTokensWithinMilliseconds = 1200,
  breakOnSilenceAfterMilliseconds,
  placement = "bottom",
  insetY = 32,
  fontFamily,
  fontSize,
  activeColor,
  inactiveColor,
  backgroundColor,
  preset,
  maxWidth,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const safeFps = Math.max(1, fps);
  const currentTimeMs = (frame / safeFps) * 1000;

  const { pages } = React.useMemo(
    () =>
      createTikTokStyleCaptions({
        captions: [...captions],
        combineTokensWithinMilliseconds,
        ...(breakOnSilenceAfterMilliseconds !== undefined
          ? { breakOnSilenceAfterMilliseconds }
          : {}),
      }),
    [
      captions,
      combineTokensWithinMilliseconds,
      breakOnSilenceAfterMilliseconds,
    ],
  );

  const activePage = findActivePage(pages, currentTimeMs);
  if (!activePage) {
    return null;
  }

  const safeArea = getSafeAreaForDimensions(width, height);
  const clampedInsetY = Math.max(
    0,
    Math.min(Math.round(safeArea.height * 0.35), Math.round(insetY)),
  );
  const resolvedMaxWidth = Math.max(
    240,
    Math.min(safeArea.width, maxWidth ?? safeArea.width),
  );
  const resolvedFontSize =
    fontSize ?? Math.max(28, Math.min(72, Math.round(safeArea.width * 0.056)));
  const resolvedFontFamily =
    fontFamily ??
    preset?.typographyRoles.lyric ??
    "Inter, system-ui, sans-serif";
  const resolvedActiveColor =
    activeColor ?? preset?.palette.captionHighlight ?? "#22D3EE";
  const resolvedInactiveColor =
    inactiveColor ?? preset?.palette.ink ?? "#F8FAFC";
  const resolvedBgColor =
    backgroundColor ?? preset?.palette.captionBg ?? "rgba(7, 9, 15, 0.84)";
  const resolvedBorderColor =
    preset?.palette.border ?? "rgba(255, 255, 255, 0.14)";

  const pageStartFrame = (activePage.startMs / 1000) * safeFps;
  const enterProgress = spring({
    frame: Math.max(0, frame - pageStartFrame),
    fps: safeFps,
    config: {
      damping: 26,
      stiffness: 240,
      mass: 0.7,
      overshootClamping: true,
    },
  });

  const translateY = interpolate(enterProgress, [0, 1], [14, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const justifyContent =
    placement === "top"
      ? "flex-start"
      : placement === "center"
        ? "center"
        : "flex-end";

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        zIndex: 40,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: safeArea.left,
          top: safeArea.top,
          width: safeArea.width,
          height: safeArea.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent,
          paddingTop: placement === "top" ? clampedInsetY : 0,
          paddingBottom: placement === "bottom" ? clampedInsetY : 0,
          boxSizing: "border-box",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            maxWidth: resolvedMaxWidth,
            padding: `${Math.round(resolvedFontSize * 0.34)}px ${Math.round(resolvedFontSize * 0.56)}px`,
            borderRadius: Math.round(resolvedFontSize * 0.38),
            backgroundColor: resolvedBgColor,
            border: `1px solid ${resolvedBorderColor}`,
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.34)",
            textAlign: "center",
            lineHeight: 1.24,
            opacity: enterProgress,
            transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
            boxSizing: "border-box",
          }}
        >
          {activePage.tokens.map((token, idx) => {
            const isActive =
              currentTimeMs >= token.fromMs && currentTimeMs < token.toMs;
            const tokenStartFrame = (token.fromMs / 1000) * safeFps;
            const activeSpring = isActive
              ? spring({
                  frame: Math.max(0, frame - tokenStartFrame),
                  fps: safeFps,
                  config: {
                    damping: 22,
                    stiffness: 320,
                    mass: 0.55,
                    overshootClamping: true,
                  },
                })
              : 0;

            const scale = isActive
              ? interpolate(activeSpring, [0, 1], [1, 1.07], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })
              : 1;

            const leadingMatch = token.text.match(/^(\s+)/);
            const leadingSpace = leadingMatch ? leadingMatch[1] : "";
            const visibleWord = leadingSpace
              ? token.text.slice(leadingSpace.length)
              : token.text;

            return (
              <React.Fragment
                key={`${activePage.startMs}-${idx}-${token.fromMs}`}
              >
                {leadingSpace}
                <span
                  style={{
                    display: "inline-block",
                    fontFamily: resolvedFontFamily,
                    fontSize: resolvedFontSize,
                    fontWeight: isActive ? 800 : 700,
                    letterSpacing: "-0.015em",
                    color: isActive
                      ? resolvedActiveColor
                      : resolvedInactiveColor,
                    backgroundColor: isActive
                      ? "rgba(255, 255, 255, 0.08)"
                      : "transparent",
                    padding: isActive
                      ? `0 ${Math.round(resolvedFontSize * 0.14)}px`
                      : "0",
                    borderRadius: Math.round(resolvedFontSize * 0.18),
                    transform: `scale(${scale.toFixed(4)})`,
                    transformOrigin: "center bottom",
                  }}
                >
                  {visibleWord}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
