import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { VideoStylePreset, VideoStyleSurface } from "./types";

export type SurfaceOverlayProps = {
  readonly preset?: VideoStylePreset;
  readonly surface?: Partial<VideoStyleSurface>;
  readonly seedOffset?: number;
  readonly gridColor?: string;
  readonly zIndex?: number;
};

const DEFAULT_SURFACE: VideoStyleSurface = {
  grainOpacity: 0.04,
  grainFps: 12,
  vignetteOpacity: 0.35,
  scanlineOpacity: 0,
  gridOpacity: 0,
  gridStyle: "none",
};

const clampOpacity = (value: number): number =>
  Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

/**
 * Deterministic film-surface overlay rendering stepped SVG turbulence grain,
 * optical radial vignette, optional scanlines, and optional geometric dot/line grids.
 */
export const SurfaceOverlay: React.FC<SurfaceOverlayProps> = ({
  preset,
  surface,
  seedOffset = 0,
  gridColor,
  zIndex = 20,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rawId = React.useId();
  const filterId = `surface-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;

  const resolvedSurface: VideoStyleSurface = {
    ...DEFAULT_SURFACE,
    ...preset?.surface,
    ...surface,
  };

  const safeFps = Math.max(1, fps);
  const safeGrainFps = Math.max(1, resolvedSurface.grainFps);
  const normalizedOffset = Math.abs(Math.trunc(seedOffset));
  const seed =
    ((Math.floor((frame / safeFps) * safeGrainFps) + normalizedOffset) % 97) +
    1;

  const grainOpacity = clampOpacity(resolvedSurface.grainOpacity);
  const vignetteOpacity = clampOpacity(resolvedSurface.vignetteOpacity);
  const scanlineOpacity = clampOpacity(resolvedSurface.scanlineOpacity);
  const gridOpacity = clampOpacity(resolvedSurface.gridOpacity);

  const resolvedGridColor = gridColor ?? preset?.palette.ink ?? "#FFFFFF";

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        zIndex,
      }}
    >
      {resolvedSurface.gridStyle === "dots" && gridOpacity > 0 ? (
        <AbsoluteFill
          style={{
            opacity: gridOpacity,
            backgroundImage: `radial-gradient(circle, ${resolvedGridColor} 1px, transparent 1px)`,
            backgroundSize: "32px 32px",
          }}
        />
      ) : null}

      {resolvedSurface.gridStyle === "lines" && gridOpacity > 0 ? (
        <AbsoluteFill
          style={{
            opacity: gridOpacity,
            backgroundImage: `linear-gradient(to right, ${resolvedGridColor} 1px, transparent 1px), linear-gradient(to bottom, ${resolvedGridColor} 1px, transparent 1px)`,
            backgroundSize: "64px 64px",
          }}
        />
      ) : null}

      {scanlineOpacity > 0 ? (
        <AbsoluteFill
          style={{
            opacity: scanlineOpacity,
            backgroundImage:
              "repeating-linear-gradient(to bottom, rgba(255, 255, 255, 0.9) 0px, rgba(255, 255, 255, 0.9) 1px, transparent 1px, transparent 4px)",
          }}
        />
      ) : null}

      {vignetteOpacity > 0 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0) 48%, rgba(0, 0, 0, ${vignetteOpacity.toFixed(3)}) 100%)`,
          }}
        />
      ) : null}

      {grainOpacity > 0 ? (
        <svg
          width="100%"
          height="100%"
          style={{
            position: "absolute",
            inset: 0,
            opacity: grainOpacity,
            mixBlendMode: "overlay",
          }}
          aria-hidden="true"
        >
          <defs>
            <filter id={filterId}>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.78"
                numOctaves={2}
                seed={seed}
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect width="100%" height="100%" filter={`url(#${filterId})`} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
