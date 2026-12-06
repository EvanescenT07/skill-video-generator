import React from "react";
import { AbsoluteFill } from "remotion";
import type { FrameAudioState } from "../utils/audio-math";

type StudioBackdropProps = {
  readonly frame: number;
  readonly fps?: number;
  readonly audioState: FrameAudioState;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly accentCyan: string;
  readonly peakCrimson: string;
  readonly glowIntensity: number;
  readonly isPeakLine: boolean;
};

export const StudioBackdrop: React.FC<StudioBackdropProps> = ({
  frame,
  fps = 30,
  audioState,
  accentPrimary,
  accentSecondary,
  accentCyan,
  peakCrimson,
  glowIntensity,
  isPeakLine,
}) => {
  const frame30 = (frame / Math.max(1, fps)) * 30;
  const pulse =
    (audioState.beatPulse * 0.55 + audioState.bass * 0.45) * glowIntensity;
  const spotlightScale = 1 + pulse * 0.14;
  const gridShiftY = (frame30 * 1.4) % 48;
  const primaryGlow = isPeakLine ? peakCrimson : accentPrimary;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 44%, #101428 0%, #070912 52%, #04050a 100%)",
        overflow: "hidden",
      }}
    >
      {/* 3D Perspective Dot-Grid Floor & Ceiling Ambience */}
      <div
        style={{
          position: "absolute",
          left: -180,
          right: -180,
          bottom: -120,
          height: 980,
          transformOrigin: "50% 100%",
          transform: `perspective(900px) rotateX(64deg) translateY(${gridShiftY}px)`,
          backgroundImage:
            "radial-gradient(rgba(167, 139, 250, 0.32) 1.6px, transparent 1.6px)",
          backgroundSize: "48px 48px",
          opacity: 0.34 + audioState.rms * 0.16,
          maskImage:
            "linear-gradient(to top, rgba(0,0,0,0.9) 15%, rgba(0,0,0,0) 92%)",
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.9) 15%, rgba(0,0,0,0) 92%)",
        }}
      />

      {/* Subtle Upper Horizon Dot-Grid */}
      <div
        style={{
          position: "absolute",
          left: -140,
          right: -140,
          top: -80,
          height: 620,
          transformOrigin: "50% 0%",
          transform: `perspective(1000px) rotateX(-58deg) translateY(${-gridShiftY * 0.6}px)`,
          backgroundImage:
            "radial-gradient(rgba(139, 92, 246, 0.22) 1.5px, transparent 1.5px)",
          backgroundSize: "52px 52px",
          opacity: 0.2 + audioState.vocal * 0.1,
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.75) 10%, rgba(0,0,0,0) 90%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.75) 10%, rgba(0,0,0,0) 90%)",
        }}
      />

      {/* Secondary Violet Nebula Halo */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "43%",
          width: 980,
          height: 980,
          marginLeft: -490,
          marginTop: -490,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${accentSecondary}44 0%, ${accentSecondary}16 40%, transparent 72%)`,
          transform: `scale(${1 + audioState.rms * 0.1})`,
          opacity: Math.min(0.95, 0.55 + audioState.vocal * 0.25),
        }}
      />

      {/* Beat-Reactive Primary Spotlight */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "58%",
          width: 880,
          height: 800,
          marginLeft: -440,
          marginTop: -400,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${primaryGlow}62 0%, ${primaryGlow}24 44%, transparent 74%)`,
          transform: `scale(${spotlightScale})`,
          opacity: Math.min(1, 0.56 + pulse * 0.44),
        }}
      />

      {/* Subtle Cyan Edge Rim Accent */}
      <div
        style={{
          position: "absolute",
          left: "18%",
          top: "28%",
          width: 440,
          height: 440,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${accentCyan}26 0%, transparent 70%)`,
          transform: `translate(${Math.sin(frame30 * 0.03) * 28}px, ${Math.cos(frame30 * 0.025) * 22}px)`,
          opacity: 0.45 + audioState.onsetPulse * 0.25,
        }}
      />

      {/* Heavy Cinematic Edge Vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 48%, transparent 38%, rgba(3, 4, 9, 0.68) 76%, rgba(2, 3, 6, 0.94) 100%)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
