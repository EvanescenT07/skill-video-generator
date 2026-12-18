import type {
  CameraAmbientFloatConfig,
  CameraMotionBlurConfig,
} from "../CameraRig3D";
import type { TypographyRoles } from "../typography";

export type VideoStylePresetId =
  | "dark-tech-keynote"
  | "swiss-editorial"
  | "clean-product-stage"
  | "data-story"
  | "kinetic-flash"
  | "neon-synth"
  | "retro-film-crt"
  | "minimal-ballad";

export type VideoStyleCategory = "reels" | "marketing" | "music" | "universal";

export type VideoStyleMotionPersonality =
  | "Playful"
  | "Premium"
  | "Corporate"
  | "Energetic";

export type VideoStylePalette = {
  readonly background: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly ink: string;
  readonly inkMuted: string;
  readonly accent: string;
  readonly secondaryAccent: string;
  readonly border: string;
  readonly captionHighlight: string;
  readonly captionBg: string;
};

export type VideoStyleSpringConfig = {
  readonly damping: number;
  readonly stiffness: number;
  readonly mass: number;
  readonly overshootClamping: boolean;
};

export type VideoStyleMotion = {
  readonly personality: VideoStyleMotionPersonality;
  readonly spring: VideoStyleSpringConfig;
  readonly bezier: readonly [number, number, number, number];
  readonly beatBreathSec: number;
};

export type VideoStyleCamera = {
  readonly perspective: number;
  readonly ambientFloat: CameraAmbientFloatConfig | false;
  readonly motionBlur: CameraMotionBlurConfig;
  readonly beatRecoilScaleKick: number;
};

export type VideoStyleGridStyle = "none" | "dots" | "lines";

export type VideoStyleSurface = {
  readonly grainOpacity: number;
  readonly grainFps: number;
  readonly vignetteOpacity: number;
  readonly scanlineOpacity: number;
  readonly gridOpacity: number;
  readonly gridStyle: VideoStyleGridStyle;
};

export type VideoStyleTransitionGrammar = {
  readonly primary: string;
  readonly secondary: string;
  readonly durationSec: number;
  readonly notes: string;
};

export type VideoStyleSfxPalette = {
  readonly transitionCue: string;
  readonly emphasisCue: string;
  readonly ambientBedMood: string;
};

export type VideoStylePreset = {
  readonly id: VideoStylePresetId;
  readonly name: string;
  readonly category: VideoStyleCategory;
  readonly essence: string;
  readonly antiPatterns: readonly string[];
  readonly palette: VideoStylePalette;
  readonly typographyRoles: TypographyRoles;
  readonly motion: VideoStyleMotion;
  readonly camera: VideoStyleCamera;
  readonly surface: VideoStyleSurface;
  readonly transitionGrammar: VideoStyleTransitionGrammar;
  readonly sfxPalette: VideoStyleSfxPalette;
};

export type VideoStylePresetOverrides = {
  readonly name?: string;
  readonly category?: VideoStyleCategory;
  readonly essence?: string;
  readonly antiPatterns?: readonly string[];
  readonly palette?: Partial<VideoStylePalette>;
  readonly typographyRoles?: Partial<TypographyRoles>;
  readonly motion?: Partial<Omit<VideoStyleMotion, "spring">> & {
    readonly spring?: Partial<VideoStyleSpringConfig>;
  };
  readonly camera?: Partial<
    Omit<VideoStyleCamera, "ambientFloat" | "motionBlur">
  > & {
    readonly ambientFloat?: CameraAmbientFloatConfig | false;
    readonly motionBlur?: Partial<CameraMotionBlurConfig>;
  };
  readonly surface?: Partial<VideoStyleSurface>;
  readonly transitionGrammar?: Partial<VideoStyleTransitionGrammar>;
  readonly sfxPalette?: Partial<VideoStyleSfxPalette>;
};
