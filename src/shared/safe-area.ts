export type SafeAreaBounds = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
};

export const SAFE_AREA_9_16: SafeAreaBounds = {
  left: 80,
  right: 1000,
  top: 240,
  bottom: 1560,
  width: 920,
  height: 1320,
  canvasWidth: 1080,
  canvasHeight: 1920,
};

export const SAFE_AREA_16_9: SafeAreaBounds = {
  left: 120,
  right: 1800,
  top: 100,
  bottom: 980,
  width: 1680,
  height: 880,
  canvasWidth: 1920,
  canvasHeight: 1080,
};

export const SAFE_AREA_1_1: SafeAreaBounds = {
  left: 80,
  right: 1000,
  top: 120,
  bottom: 960,
  width: 920,
  height: 840,
  canvasWidth: 1080,
  canvasHeight: 1080,
};

const SAFE_AREA_PRESETS: readonly SafeAreaBounds[] = [
  SAFE_AREA_9_16,
  SAFE_AREA_16_9,
  SAFE_AREA_1_1,
];

/**
 * Resolve deterministic safe-area bounds for any canvas dimension by selecting
 * the closest aspect-ratio preset (9:16, 16:9, or 1:1) and scaling proportionally.
 */
export const getSafeAreaForDimensions = (
  width: number,
  height: number,
): SafeAreaBounds => {
  const safeWidth =
    Number.isFinite(width) && width > 0 ? Math.round(width) : 1080;
  const safeHeight =
    Number.isFinite(height) && height > 0 ? Math.round(height) : 1920;
  const targetAspect = safeWidth / safeHeight;

  let closest = SAFE_AREA_9_16;
  let smallestDiff = Number.POSITIVE_INFINITY;

  for (const preset of SAFE_AREA_PRESETS) {
    const presetAspect = preset.canvasWidth / preset.canvasHeight;
    const diff = Math.abs(targetAspect - presetAspect);
    if (diff < smallestDiff) {
      smallestDiff = diff;
      closest = preset;
    }
  }

  if (
    safeWidth === closest.canvasWidth &&
    safeHeight === closest.canvasHeight
  ) {
    return closest;
  }

  const scaleX = safeWidth / closest.canvasWidth;
  const scaleY = safeHeight / closest.canvasHeight;
  const left = Math.round(closest.left * scaleX);
  const right = Math.round(closest.right * scaleX);
  const top = Math.round(closest.top * scaleY);
  const bottom = Math.round(closest.bottom * scaleY);

  return {
    left,
    right,
    top,
    bottom,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    canvasWidth: safeWidth,
    canvasHeight: safeHeight,
  };
};
