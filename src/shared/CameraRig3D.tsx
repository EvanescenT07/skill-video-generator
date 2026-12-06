import React from "react";
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type CameraWaypoint = {
  readonly timeSec: number;
  readonly x: number;
  readonly y: number;
  readonly scale?: number;
  readonly rotateX?: number;
  readonly rotateY?: number;
  readonly rotateZ?: number;
};

export type CameraSpringFollowConfig = {
  readonly x?: number;
  readonly y?: number;
  readonly triggerSec?: number;
  readonly damping?: number;
  readonly stiffness?: number;
  readonly mass?: number;
};

export type CameraAmbientFloatConfig = {
  readonly amplitudeX?: number;
  readonly amplitudeY?: number;
  readonly amplitudeRotateZ?: number;
  readonly speed?: number;
};

export type CameraBeatRecoilConfig = {
  readonly pulse: number;
  readonly scaleKick?: number;
  readonly rotateXKick?: number;
  readonly zKick?: number;
};

export type CameraMotionBlurConfig = {
  readonly shutterAngle?: number;
  readonly samples?: number;
  readonly disabled?: boolean;
  readonly disabledInPreview?: boolean;
};

export type CameraRig3DProps = {
  readonly children: React.ReactNode;
  readonly waypoints?: readonly CameraWaypoint[];
  /** Cubic-bezier control points for waypoint interpolation (smooth whip-pans). */
  readonly easingBezier?: readonly [number, number, number, number];
  /** "camera" pans the virtual camera to (x, y) by shifting stage (-x, -y); "stage" applies (+x, +y) directly. */
  readonly coordinateMode?: "camera" | "stage";
  readonly perspective?: number;
  readonly transformOrigin?: string;
  readonly springFollow?: CameraSpringFollowConfig;
  readonly ambientFloat?: CameraAmbientFloatConfig | false;
  readonly beatRecoil?: CameraBeatRecoilConfig;
  readonly motionBlur?: CameraMotionBlurConfig;
  readonly style?: React.CSSProperties;
};

type ResolvedPose = {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotateX: number;
  readonly rotateY: number;
  readonly rotateZ: number;
};

const DEFAULT_WAYPOINT: CameraWaypoint = {
  timeSec: 0,
  x: 0,
  y: 0,
  scale: 1,
  rotateX: 0,
  rotateY: 0,
  rotateZ: 0,
};

const normalizeWaypoint = (wp: CameraWaypoint): ResolvedPose => ({
  x: wp.x,
  y: wp.y,
  scale: wp.scale ?? 1,
  rotateX: wp.rotateX ?? 0,
  rotateY: wp.rotateY ?? 0,
  rotateZ: wp.rotateZ ?? 0,
});

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const evaluateWaypoints = (
  waypoints: readonly CameraWaypoint[],
  sec: number,
  bezier: readonly [number, number, number, number],
): ResolvedPose => {
  if (waypoints.length === 0) {
    return normalizeWaypoint(DEFAULT_WAYPOINT);
  }
  const sorted = [...waypoints].sort((a, b) => a.timeSec - b.timeSec);
  if (sec <= sorted[0].timeSec || sorted.length === 1) {
    return normalizeWaypoint(sorted[0]);
  }
  const last = sorted[sorted.length - 1];
  if (sec >= last.timeSec) {
    return normalizeWaypoint(last);
  }

  let prev = sorted[0];
  let next = last;
  for (let i = 0; i < sorted.length - 1; i += 1) {
    if (sec >= sorted[i].timeSec && sec <= sorted[i + 1].timeSec) {
      prev = sorted[i];
      next = sorted[i + 1];
      break;
    }
  }

  const span = Math.max(1e-4, next.timeSec - prev.timeSec);
  const easingFn = Easing.bezier(bezier[0], bezier[1], bezier[2], bezier[3]);
  const t = interpolate(sec, [prev.timeSec, prev.timeSec + span], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easingFn,
  });

  const a = normalizeWaypoint(prev);
  const b = normalizeWaypoint(next);
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    scale: lerp(a.scale, b.scale, t),
    rotateX: lerp(a.rotateX, b.rotateX, t),
    rotateY: lerp(a.rotateY, b.rotateY, t),
    rotateZ: lerp(a.rotateZ, b.rotateZ, t),
  };
};

/**
 * Deterministic virtual-world 3D camera rig driven solely by Remotion frame/time math.
 * Supports cubic-bezier whip-pan waypoints, critically-damped spring follow offsets,
 * gentle time-based ambient float, beat recoil, and optional HTML-in-canvas motion blur.
 */
export const CameraRig3D: React.FC<CameraRig3DProps> = ({
  children,
  waypoints = [DEFAULT_WAYPOINT],
  easingBezier = [0.22, 1, 0.36, 1],
  coordinateMode = "camera",
  perspective = 1400,
  transformOrigin = "50% 50%",
  springFollow,
  ambientFloat = {
    amplitudeX: 6,
    amplitudeY: 4,
    amplitudeRotateZ: 0.35,
    speed: 1,
  },
  beatRecoil,
  motionBlur,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const safeFps = Math.max(1, fps);
  const sec = frame / safeFps;

  const basePose = React.useMemo(
    () => evaluateWaypoints(waypoints, sec, easingBezier),
    [waypoints, sec, easingBezier],
  );

  let followX = 0;
  let followY = 0;
  if (springFollow) {
    const triggerFrame = Math.round((springFollow.triggerSec ?? 0) * safeFps);
    const springProgress = spring({
      frame: Math.max(0, frame - triggerFrame),
      fps: safeFps,
      config: {
        damping: springFollow.damping ?? 24,
        stiffness: springFollow.stiffness ?? 140,
        mass: springFollow.mass ?? 1,
        overshootClamping: true,
      },
    });
    followX = (springFollow.x ?? 0) * springProgress;
    followY = (springFollow.y ?? 0) * springProgress;
  }

  let floatX = 0;
  let floatY = 0;
  let floatRotateZ = 0;
  if (ambientFloat !== false) {
    const speed = ambientFloat.speed ?? 1;
    floatX = Math.sin(sec * 0.85 * speed) * (ambientFloat.amplitudeX ?? 6);
    floatY = Math.cos(sec * 0.65 * speed) * (ambientFloat.amplitudeY ?? 4);
    floatRotateZ =
      Math.sin(sec * 0.5 * speed) * (ambientFloat.amplitudeRotateZ ?? 0.35);
  }

  const pulse = beatRecoil ? Math.max(0, Math.min(1, beatRecoil.pulse)) : 0;
  const recoilScale = beatRecoil ? 1 + pulse * (beatRecoil.scaleKick ?? 0.018) : 1;
  const recoilRotateX = beatRecoil
    ? pulse * (beatRecoil.rotateXKick ?? -0.8)
    : 0;
  const recoilZ = beatRecoil ? pulse * (beatRecoil.zKick ?? 14) : 0;

  const sign = coordinateMode === "camera" ? -1 : 1;
  const tx = sign * (basePose.x + followX) + floatX;
  const ty = sign * (basePose.y + followY) + floatY;
  const finalScale = Math.max(0.05, basePose.scale * recoilScale);
  const finalRotateX = basePose.rotateX + recoilRotateX;
  const finalRotateY = basePose.rotateY;
  const finalRotateZ = basePose.rotateZ + floatRotateZ;

  const stageTransform = [
    `perspective(${perspective}px)`,
    `rotateX(${finalRotateX.toFixed(3)}deg)`,
    `rotateY(${finalRotateY.toFixed(3)}deg)`,
    `rotateZ(${finalRotateZ.toFixed(3)}deg)`,
    `scale(${finalScale.toFixed(5)})`,
    `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${recoilZ.toFixed(2)}px)`,
  ].join(" ");

  const rigContent = (
    <AbsoluteFill
      style={{
        transformOrigin,
        transform: stageTransform,
        willChange: "transform",
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );

  if (motionBlur && !motionBlur.disabled) {
    return (
      <HtmlInCanvasMotionBlur
        width={width}
        height={height}
        shutterAngle={motionBlur.shutterAngle ?? 180}
        samples={motionBlur.samples ?? 8}
        disabledInPreview={motionBlur.disabledInPreview}
      >
        {rigContent}
      </HtmlInCanvasMotionBlur>
    );
  }

  return rigContent;
};
