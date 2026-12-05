import React from "react";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { AppUiShowcaseProps } from "./schema";

const { fontFamily: sansFont } = loadSpaceGrotesk("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

const { fontFamily: monoFont } = loadJetBrainsMono("normal", {
  weights: ["400", "500", "700"],
  subsets: ["latin"],
});

const SPARKLINE_POINTS = [
  { x: 0, y: 78 },
  { x: 64, y: 66 },
  { x: 128, y: 72 },
  { x: 192, y: 46 },
  { x: 256, y: 52 },
  { x: 320, y: 26 },
  { x: 384, y: 31 },
  { x: 448, y: 12 },
] as const;

const SPARKLINE_PATH = SPARKLINE_POINTS.map((pt, idx) =>
  `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`,
).join(" ");

export const AppUiShowcase: React.FC<AppUiShowcaseProps> = ({
  appName,
  tagline,
  ctaText,
  accentColor,
  secondaryColor,
  stats,
  referenceImageFile,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  // Entrance & 3D stage motion
  const enterSpring = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 110 },
  });

  // Simulated pointer glide -> click at f=132..142 -> camera zoom-to-click
  const cursorTravel = interpolate(frame, [88, 128], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorOpacity = interpolate(frame, [80, 92, 168, 180], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const clickDown = interpolate(frame, [130, 135, 142], [1, 0.86, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleProgress = interpolate(frame, [133, 158], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const zoomFactor = interpolate(
    frame,
    [118, 142, 168, 192],
    [1, 1.14, 1.14, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    },
  );
  const zoomShiftY = interpolate(
    frame,
    [118, 142, 168, 192],
    [0, isPortrait ? -56 : -34, isPortrait ? -56 : -34, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    },
  );
  const zoomShiftX = interpolate(
    frame,
    [118, 142, 168, 192],
    [0, isPortrait ? -24 : -48, isPortrait ? -24 : -48, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.22, 1, 0.36, 1),
    },
  );

  // Closing device/toast reveal
  const toastProgress = spring({
    frame: Math.max(0, frame - 140),
    fps,
    config: { damping: 16, stiffness: 150 },
  });
  const closingBlend = interpolate(frame, [176, 196], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const sparkReveal = interpolate(frame, [18, 72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  const tiltX = interpolate(frame, [0, 120, 239], [6, 2.5, 4], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const tiltY = interpolate(frame, [0, 120, 239], [-7, -2, -5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const hasReferenceImage = referenceImageFile.trim().length > 0;
  const cardWidth = isPortrait ? 860 : 940;
  const cursorStartX = isPortrait ? 210 : 250;
  const cursorStartY = isPortrait ? 310 : 280;
  const cursorEndX = isPortrait ? 655 : 735;
  const cursorEndY = isPortrait ? 570 : 510;
  const cursorX = interpolate(cursorTravel, [0, 1], [cursorStartX, cursorEndX]);
  const cursorY = interpolate(cursorTravel, [0, 1], [cursorStartY, cursorEndY]);

  const safeStyle: React.CSSProperties = isPortrait
    ? {
        position: "absolute",
        top: 240,
        left: 80,
        width: 920,
        height: 1320,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center",
      }
    : {
        position: "absolute",
        top: 84,
        left: 100,
        width: 1720,
        height: 912,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 64,
      };

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 30% 25%, #121830 0%, #070913 55%, #04050b 100%)",
        fontFamily: sansFont,
        overflow: "hidden",
      }}
    >
      {/* Ambient Perspective Grid */}
      <div
        style={{
          position: "absolute",
          inset: -120,
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.22) 1.5px, transparent 1.5px)",
          backgroundSize: "44px 44px",
          opacity: 0.3,
        }}
      />

      {/* Ambient Dual Glow */}
      <div
        style={{
          position: "absolute",
          left: isPortrait ? "50%" : "64%",
          top: isPortrait ? "48%" : "46%",
          width: 920,
          height: 920,
          marginLeft: -460,
          marginTop: -460,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${accentColor}38 0%, ${secondaryColor}1e 42%, transparent 72%)`,
        }}
      />

      <div style={safeStyle}>
        {/* Editorial Intro / Brand Lockup */}
        <div
          style={{
            width: isPortrait ? "100%" : 660,
            display: "flex",
            flexDirection: "column",
            gap: isPortrait ? 14 : 22,
            opacity: enterSpring,
            transform: `translateY(${interpolate(enterSpring, [0, 1], [28, 0])}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                backgroundColor: `${accentColor}26`,
                border: `1px solid ${accentColor}77`,
                color: "#e2e8f0",
                fontFamily: monoFont,
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: "0.06em",
              }}
            >
              APP MOTION DEMO
            </span>
            <span
              style={{
                color: "#94a3b8",
                fontFamily: monoFont,
                fontSize: 15,
              }}
            >
              100% DETERMINISTIC
            </span>
          </div>

          <h1
            style={{
              margin: 0,
              fontSize: isPortrait ? 68 : 76,
              lineHeight: 1.04,
              fontWeight: 700,
              color: "#f8fafc",
              letterSpacing: "-0.03em",
            }}
          >
            {appName}
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: isPortrait ? 28 : 30,
              lineHeight: 1.35,
              color: "#cbd5e1",
            }}
          >
            {tagline}
          </p>

          {/* Compact Status Pill Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginTop: 6,
            }}
          >
            <span
              style={{
                padding: "8px 14px",
                borderRadius: 10,
                backgroundColor: "rgba(15, 23, 42, 0.85)",
                border: `1px solid ${secondaryColor}55`,
                color: "#e2e8f0",
                fontFamily: monoFont,
                fontSize: 15,
              }}
            >
              {frame >= 140 ? "● ACTION CONFIRMED" : "● INTERACTIVE WORKSPACE"}
            </span>
          </div>
        </div>

        {/* Camera Stage: Reconstructed App Dashboard + Optional Closing Device */}
        <div
          style={{
            position: "relative",
            width: cardWidth,
            height: isPortrait ? 860 : 720,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `translate(${zoomShiftX}px, ${zoomShiftY}px) scale(${zoomFactor})`,
          }}
        >
          {/* Reconstructed App UI Card */}
          <div
            style={{
              position: "relative",
              width: cardWidth,
              padding: 32,
              borderRadius: 26,
              background:
                "linear-gradient(160deg, rgba(17, 24, 39, 0.96) 0%, rgba(9, 12, 24, 0.98) 100%)",
              border: `1.5px solid ${accentColor}55`,
              boxShadow: `0 32px 90px rgba(0, 0, 0, 0.75), 0 0 42px ${accentColor}2e`,
              transform: `perspective(1400px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${interpolate(enterSpring, [0, 1], [0.92, 1])})`,
              display: "flex",
              flexDirection: "column",
              gap: 24,
              opacity: hasReferenceImage ? 1 - closingBlend * 0.85 : 1,
            }}
          >
            {/* App Top Bar */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: 18,
                borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    background: `linear-gradient(135deg, ${accentColor}, ${secondaryColor})`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 18,
                  }}
                >
                  {appName.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div
                    style={{
                      color: "#f8fafc",
                      fontSize: 20,
                      fontWeight: 700,
                    }}
                  >
                    {appName} Studio
                  </div>
                  <div
                    style={{
                      color: "#64748b",
                      fontSize: 14,
                      fontFamily: monoFont,
                    }}
                  >
                    live-telemetry.tsx
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  backgroundColor: "rgba(30, 41, 59, 0.72)",
                  color: "#38bdf8",
                  fontFamily: monoFont,
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                v1.0 · ONLINE
              </div>
            </div>

            {/* Animated Metric Tiles */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${Math.min(3, stats.length)}, minmax(0, 1fr))`,
                gap: 16,
              }}
            >
              {stats.slice(0, 3).map((stat, idx) => {
                const statSpring = spring({
                  frame: Math.max(0, frame - (20 + idx * 10)),
                  fps,
                  config: { damping: 200 },
                });
                const displayVal = Math.round(stat.value * statSpring);
                return (
                  <div
                    key={stat.label}
                    style={{
                      padding: "18px 20px",
                      borderRadius: 16,
                      backgroundColor: "rgba(15, 23, 42, 0.85)",
                      border: "1px solid rgba(148, 163, 184, 0.18)",
                      opacity: statSpring,
                      transform: `translateY(${interpolate(statSpring, [0, 1], [18, 0])}px)`,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 15,
                        color: "#94a3b8",
                        marginBottom: 8,
                      }}
                    >
                      {stat.label}
                    </div>
                    <div
                      style={{
                        fontSize: 40,
                        fontWeight: 700,
                        color: "#f8fafc",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {displayVal.toLocaleString()}
                      <span style={{ color: accentColor, fontSize: 26 }}>
                        {stat.suffix}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Activity Trend Card */}
            <div
              style={{
                padding: "20px 24px",
                borderRadius: 18,
                backgroundColor: "rgba(15, 23, 42, 0.72)",
                border: "1px solid rgba(148, 163, 184, 0.14)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontFamily: monoFont,
                  fontSize: 14,
                  color: "#94a3b8",
                }}
              >
                <span>THROUGHPUT VELOCITY</span>
                <span style={{ color: secondaryColor }}>+42.8%</span>
              </div>
              <svg
                width="100%"
                height="96"
                viewBox="0 0 448 92"
                preserveAspectRatio="none"
              >
                <path
                  d={SPARKLINE_PATH}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="620"
                  strokeDashoffset={620 * (1 - sparkReveal)}
                />
              </svg>
            </div>

            {/* Bottom Action Bar + Simulated CTA Button */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: 8,
              }}
            >
              <div
                style={{
                  padding: "10px 16px",
                  borderRadius: 12,
                  backgroundColor:
                    frame >= 140
                      ? "rgba(16, 185, 129, 0.16)"
                      : "rgba(30, 41, 59, 0.65)",
                  border:
                    frame >= 140
                      ? "1px solid rgba(52, 211, 153, 0.55)"
                      : "1px solid rgba(148, 163, 184, 0.18)",
                  color: frame >= 140 ? "#6ee7b7" : "#94a3b8",
                  fontFamily: monoFont,
                  fontSize: 15,
                  opacity: frame >= 140 ? toastProgress : 0.9,
                }}
              >
                {frame >= 140
                  ? "Deploy pipeline active ✓"
                  : "Ready for workspace action"}
              </div>

              <div style={{ position: "relative" }}>
                {/* Click Ripple */}
                {rippleProgress > 0 && rippleProgress < 1 ? (
                  <div
                    style={{
                      position: "absolute",
                      inset: -14 * rippleProgress,
                      borderRadius: 18,
                      border: `2px solid ${accentColor}`,
                      opacity: 1 - rippleProgress,
                    }}
                  />
                ) : null}

                <div
                  style={{
                    padding: "16px 28px",
                    borderRadius: 14,
                    background: `linear-gradient(135deg, ${accentColor}, ${secondaryColor})`,
                    color: "#ffffff",
                    fontSize: 20,
                    fontWeight: 700,
                    transform: `scale(${clickDown})`,
                    boxShadow: `0 12px 32px ${accentColor}55`,
                  }}
                >
                  {ctaText}
                </div>
              </div>
            </div>

            {/* Simulated SVG Pointer Cursor */}
            <div
              style={{
                position: "absolute",
                left: cursorX,
                top: cursorY,
                opacity: cursorOpacity,
                transform: `scale(${clickDown})`,
                pointerEvents: "none",
              }}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 3L19 11.5L11.5 13.5L9 20.5L4 3Z"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* Optional Closing Device Mockup when referenceImageFile is provided */}
          {hasReferenceImage && closingBlend > 0 ? (
            <div
              style={{
                position: "absolute",
                width: isPortrait ? 520 : 640,
                padding: 16,
                borderRadius: 28,
                backgroundColor: "#0b1120",
                border: `2px solid ${accentColor}88`,
                boxShadow: "0 30px 90px rgba(0,0,0,0.85)",
                opacity: closingBlend,
                transform: `scale(${interpolate(closingBlend, [0, 1], [0.88, 1])})`,
              }}
            >
              <Img
                src={staticFile(referenceImageFile)}
                style={{
                  width: "100%",
                  borderRadius: 18,
                  display: "block",
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
