import type {
  VideoStylePreset,
  VideoStylePresetId,
  VideoStylePresetOverrides,
} from "./types";

export const VIDEO_STYLE_PRESET_IDS: readonly VideoStylePresetId[] = [
  "dark-tech-keynote",
  "swiss-editorial",
  "clean-product-stage",
  "data-story",
  "kinetic-flash",
  "neon-synth",
  "retro-film-crt",
  "minimal-ballad",
] as const;

export const VIDEO_STYLE_PRESETS: Record<VideoStylePresetId, VideoStylePreset> =
  {
    "dark-tech-keynote": {
      id: "dark-tech-keynote",
      name: "Dark Tech Keynote",
      category: "marketing",
      essence:
        "Precision obsidian stage with razor-sharp hairline surfaces, restrained luminous accents, and smooth 3D whip-pan camera choreography.",
      antiPatterns: [
        "No muddy gray-on-gray cards without clear surface elevation contrast",
        "No generic cross-dissolves between product screens",
        "No bouncy cartoon overshoot on enterprise hardware frames",
      ],
      palette: {
        background: "#07090F",
        surface: "#0F1420",
        surfaceElevated: "#171E2E",
        ink: "#F8FAFC",
        inkMuted: "#94A3B8",
        accent: "#6366F1",
        secondaryAccent: "#22D3EE",
        border: "rgba(148, 163, 184, 0.18)",
        captionHighlight: "#22D3EE",
        captionBg: "rgba(7, 9, 15, 0.84)",
      },
      typographyRoles: {
        display: "Inter, system-ui, sans-serif",
        lyric: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, monospace",
        accentItalic: "Instrument Serif, Georgia, serif",
      },
      motion: {
        personality: "Premium",
        spring: {
          damping: 26,
          stiffness: 170,
          mass: 1,
          overshootClamping: true,
        },
        bezier: [0.22, 1, 0.36, 1],
        beatBreathSec: 0.35,
      },
      camera: {
        perspective: 1450,
        ambientFloat: {
          amplitudeX: 5,
          amplitudeY: 3.5,
          amplitudeRotateZ: 0.25,
          speed: 0.85,
        },
        motionBlur: {
          shutterAngle: 140,
          samples: 6,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.012,
      },
      surface: {
        grainOpacity: 0.04,
        grainFps: 12,
        vignetteOpacity: 0.38,
        scanlineOpacity: 0,
        gridOpacity: 0.06,
        gridStyle: "dots",
      },
      transitionGrammar: {
        primary: "camera-whip-pan",
        secondary: "directional-wipe",
        durationSec: 0.38,
        notes:
          "Lead cuts with camera momentum and let foreground UI settle 2 frames after container lock.",
      },
      sfxPalette: {
        transitionCue: "whoosh",
        emphasisCue: "click",
        ambientBedMood: "minimal-pulse-sub",
      },
    },

    "swiss-editorial": {
      id: "swiss-editorial",
      name: "Swiss Editorial",
      category: "universal",
      essence:
        "Archival warm-paper canvas anchored by strict typographic grid lines, high-contrast ink hierarchy, and decisive architectural cuts.",
      antiPatterns: [
        "No neon outer glows or soft radial drop shadows",
        "No wobbly camera float that blurs baseline alignment",
        "No centered symmetrical filler boxes",
      ],
      palette: {
        background: "#F4F1EA",
        surface: "#EAE5DA",
        surfaceElevated: "#FFFFFF",
        ink: "#121212",
        inkMuted: "#57534E",
        accent: "#D9381E",
        secondaryAccent: "#1D4ED8",
        border: "rgba(18, 18, 18, 0.2)",
        captionHighlight: "#D9381E",
        captionBg: "rgba(244, 241, 234, 0.94)",
      },
      typographyRoles: {
        display: "Helvetica Neue, Arial, sans-serif",
        lyric: "Helvetica Neue, Arial, sans-serif",
        mono: "IBM Plex Mono, monospace",
        accentItalic: "Newsreader, Georgia, serif",
      },
      motion: {
        personality: "Corporate",
        spring: {
          damping: 30,
          stiffness: 240,
          mass: 0.9,
          overshootClamping: true,
        },
        bezier: [0.2, 0, 0, 1],
        beatBreathSec: 0.4,
      },
      camera: {
        perspective: 1600,
        ambientFloat: false,
        motionBlur: {
          shutterAngle: 90,
          samples: 4,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.008,
      },
      surface: {
        grainOpacity: 0.045,
        grainFps: 8,
        vignetteOpacity: 0.12,
        scanlineOpacity: 0,
        gridOpacity: 0.07,
        gridStyle: "lines",
      },
      transitionGrammar: {
        primary: "hard-rule-wipe",
        secondary: "mask-reveal-slide",
        durationSec: 0.28,
        notes:
          "Snap headlines along explicit grid coordinates; avoid diagonal drift.",
      },
      sfxPalette: {
        transitionCue: "tap",
        emphasisCue: "click",
        ambientBedMood: "dry-percussive-pulse",
      },
    },

    "clean-product-stage": {
      id: "clean-product-stage",
      name: "Clean Product Stage",
      category: "marketing",
      essence:
        "Daylight studio slate-white backdrop designed for crisp SaaS and mobile app walkthroughs with tactile cursor focus and clean card depth.",
      antiPatterns: [
        "No low-contrast pastel text over white surfaces",
        "No excessive film grain or CRT scanlines obscuring UI legibility",
        "No jittery micro-bounces during pointer glides",
      ],
      palette: {
        background: "#F8FAFC",
        surface: "#EFF4F9",
        surfaceElevated: "#FFFFFF",
        ink: "#0F172A",
        inkMuted: "#475569",
        accent: "#2563EB",
        secondaryAccent: "#059669",
        border: "rgba(15, 23, 42, 0.12)",
        captionHighlight: "#2563EB",
        captionBg: "rgba(15, 23, 42, 0.9)",
      },
      typographyRoles: {
        display: "Plus Jakarta Sans, system-ui, sans-serif",
        lyric: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, monospace",
        accentItalic: "Playfair Display, Georgia, serif",
      },
      motion: {
        personality: "Corporate",
        spring: {
          damping: 24,
          stiffness: 185,
          mass: 0.95,
          overshootClamping: true,
        },
        bezier: [0.25, 0.1, 0.25, 1],
        beatBreathSec: 0.35,
      },
      camera: {
        perspective: 1400,
        ambientFloat: {
          amplitudeX: 3.5,
          amplitudeY: 2.5,
          amplitudeRotateZ: 0.18,
          speed: 0.75,
        },
        motionBlur: {
          shutterAngle: 120,
          samples: 6,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.01,
      },
      surface: {
        grainOpacity: 0.02,
        grainFps: 10,
        vignetteOpacity: 0.08,
        scanlineOpacity: 0,
        gridOpacity: 0.05,
        gridStyle: "dots",
      },
      transitionGrammar: {
        primary: "spring-card-push",
        secondary: "zoom-focus-cut",
        durationSec: 0.34,
        notes:
          "Pair pointer arrival with a 2-frame ripple and crisp UI state transition.",
      },
      sfxPalette: {
        transitionCue: "whoosh",
        emphasisCue: "chime",
        ambientBedMood: "bright-corporate-minimal",
      },
    },

    "data-story": {
      id: "data-story",
      name: "Data Story",
      category: "reels",
      essence:
        "Analytical midnight-navy visual journalism stage built for animated charts, count-ups, and spoken-narration callouts.",
      antiPatterns: [
        "No non-tabular proportional digits during animated counters",
        "No overlapping axis labels with bottom Reels caption zone",
        "No decorative flourishes competing with primary metric deltas",
      ],
      palette: {
        background: "#0B1220",
        surface: "#121C30",
        surfaceElevated: "#1A2742",
        ink: "#F1F5F9",
        inkMuted: "#94A3B8",
        accent: "#F59E0B",
        secondaryAccent: "#38BDF8",
        border: "rgba(56, 189, 248, 0.2)",
        captionHighlight: "#F59E0B",
        captionBg: "rgba(11, 18, 32, 0.88)",
      },
      typographyRoles: {
        display: "Space Grotesk, system-ui, sans-serif",
        lyric: "Inter, system-ui, sans-serif",
        mono: "IBM Plex Mono, monospace",
        accentItalic: "Fraunces, Georgia, serif",
      },
      motion: {
        personality: "Corporate",
        spring: {
          damping: 25,
          stiffness: 195,
          mass: 0.9,
          overshootClamping: true,
        },
        bezier: [0.16, 1, 0.3, 1],
        beatBreathSec: 0.4,
      },
      camera: {
        perspective: 1500,
        ambientFloat: {
          amplitudeX: 3,
          amplitudeY: 2,
          amplitudeRotateZ: 0.15,
          speed: 0.7,
        },
        motionBlur: {
          shutterAngle: 110,
          samples: 5,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.01,
      },
      surface: {
        grainOpacity: 0.03,
        grainFps: 12,
        vignetteOpacity: 0.32,
        scanlineOpacity: 0,
        gridOpacity: 0.08,
        gridStyle: "lines",
      },
      transitionGrammar: {
        primary: "metric-rail-wipe",
        secondary: "chart-datum-zoom",
        durationSec: 0.32,
        notes:
          "Reveal chart axes before plotting data strokes; anchor numbers with tabular-nums.",
      },
      sfxPalette: {
        transitionCue: "tap",
        emphasisCue: "chime",
        ambientBedMood: "analytical-marimba-pulse",
      },
    },

    "kinetic-flash": {
      id: "kinetic-flash",
      name: "Kinetic Flash",
      category: "reels",
      essence:
        "High-contrast pitch-black typographic punch built for rapid hooks, tight beat cuts, and high-visibility lime/coral callouts.",
      antiPatterns: [
        "No sleepy multi-second crossfades",
        "No low-contrast pastel gradients behind body copy",
        "No long unpunctuated paragraphs on screen at once",
      ],
      palette: {
        background: "#050505",
        surface: "#111111",
        surfaceElevated: "#1C1C1C",
        ink: "#FFFFFF",
        inkMuted: "#A1A1AA",
        accent: "#D9F99D",
        secondaryAccent: "#FB7185",
        border: "rgba(255, 255, 255, 0.18)",
        captionHighlight: "#D9F99D",
        captionBg: "rgba(5, 5, 5, 0.9)",
      },
      typographyRoles: {
        display: "Syne, Impact, sans-serif",
        lyric: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, monospace",
        accentItalic: "Instrument Serif, Georgia, serif",
      },
      motion: {
        personality: "Energetic",
        spring: {
          damping: 16,
          stiffness: 290,
          mass: 0.72,
          overshootClamping: false,
        },
        bezier: [0.12, 0.95, 0.2, 1],
        beatBreathSec: 0.18,
      },
      camera: {
        perspective: 1150,
        ambientFloat: {
          amplitudeX: 7,
          amplitudeY: 5,
          amplitudeRotateZ: 0.5,
          speed: 1.35,
        },
        motionBlur: {
          shutterAngle: 180,
          samples: 8,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.026,
      },
      surface: {
        grainOpacity: 0.055,
        grainFps: 18,
        vignetteOpacity: 0.42,
        scanlineOpacity: 0,
        gridOpacity: 0,
        gridStyle: "none",
      },
      transitionGrammar: {
        primary: "snap-scale-punch",
        secondary: "invert-flash-cut",
        durationSec: 0.16,
        notes:
          "Cut strictly on transient hits or stressed syllables; hold hero words long enough to read.",
      },
      sfxPalette: {
        transitionCue: "thump",
        emphasisCue: "riser",
        ambientBedMood: "driving-percussive-trap",
      },
    },

    "neon-synth": {
      id: "neon-synth",
      name: "Neon Synth",
      category: "music",
      essence:
        "Deep violet nightstage energized by magenta-cyan luminescence, reactive beat recoil, and kinetic motion-blurred camera drift.",
      antiPatterns: [
        "No flat pure-white backgrounds washing out glow hierarchy",
        "No illegible thin serif captions over bright bloom flares",
        "No static camera lock during chorus drops",
      ],
      palette: {
        background: "#090514",
        surface: "#140B29",
        surfaceElevated: "#1F123D",
        ink: "#F8FAFC",
        inkMuted: "#C4B5FD",
        accent: "#EC4899",
        secondaryAccent: "#06B6D4",
        border: "rgba(236, 72, 153, 0.28)",
        captionHighlight: "#06B6D4",
        captionBg: "rgba(9, 5, 20, 0.85)",
      },
      typographyRoles: {
        display: "Outfit, system-ui, sans-serif",
        lyric: "Space Grotesk, system-ui, sans-serif",
        mono: "JetBrains Mono, monospace",
        accentItalic: "Playfair Display, Georgia, serif",
      },
      motion: {
        personality: "Playful",
        spring: {
          damping: 18,
          stiffness: 230,
          mass: 0.85,
          overshootClamping: false,
        },
        bezier: [0.19, 1, 0.22, 1],
        beatBreathSec: 0.25,
      },
      camera: {
        perspective: 1200,
        ambientFloat: {
          amplitudeX: 9,
          amplitudeY: 6.5,
          amplitudeRotateZ: 0.65,
          speed: 1.2,
        },
        motionBlur: {
          shutterAngle: 180,
          samples: 8,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.024,
      },
      surface: {
        grainOpacity: 0.04,
        grainFps: 15,
        vignetteOpacity: 0.45,
        scanlineOpacity: 0.05,
        gridOpacity: 0.08,
        gridStyle: "lines",
      },
      transitionGrammar: {
        primary: "whip-pan-iris",
        secondary: "beat-flash-push",
        durationSec: 0.24,
        notes:
          "Sync downbeat pulses to scale kick and subtle perspective tilt.",
      },
      sfxPalette: {
        transitionCue: "riser",
        emphasisCue: "thump",
        ambientBedMood: "analog-synthwave-bass",
      },
    },

    "retro-film-crt": {
      id: "retro-film-crt",
      name: "Retro Film CRT",
      category: "music",
      essence:
        "Warm amber-phosphor and charcoal analog monitor aesthetic with stepped 12fps film grain, subtle scanlines, and optical vignette.",
      antiPatterns: [
        "No ultra-clean sterile SaaS white cards",
        "No excessive scanline opacity that destroys text legibility",
        "No 60fps jitter on grain texture (keep grain stepped at 12fps)",
      ],
      palette: {
        background: "#0D110E",
        surface: "#161D18",
        surfaceElevated: "#202A23",
        ink: "#F6F1E1",
        inkMuted: "#A3B1A6",
        accent: "#FFB000",
        secondaryAccent: "#34D399",
        border: "rgba(255, 176, 0, 0.24)",
        captionHighlight: "#FFB000",
        captionBg: "rgba(13, 17, 14, 0.88)",
      },
      typographyRoles: {
        display: "Courier Prime, monospace",
        lyric: "IBM Plex Mono, monospace",
        mono: "IBM Plex Mono, monospace",
        accentItalic: "Newsreader, Georgia, serif",
      },
      motion: {
        personality: "Energetic",
        spring: {
          damping: 22,
          stiffness: 200,
          mass: 1,
          overshootClamping: true,
        },
        bezier: [0.3, 0, 0.2, 1],
        beatBreathSec: 0.3,
      },
      camera: {
        perspective: 1300,
        ambientFloat: {
          amplitudeX: 5,
          amplitudeY: 4,
          amplitudeRotateZ: 0.4,
          speed: 0.9,
        },
        motionBlur: {
          shutterAngle: 160,
          samples: 6,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.016,
      },
      surface: {
        grainOpacity: 0.085,
        grainFps: 12,
        vignetteOpacity: 0.52,
        scanlineOpacity: 0.09,
        gridOpacity: 0,
        gridStyle: "none",
      },
      transitionGrammar: {
        primary: "phosphor-gate-wipe",
        secondary: "frame-gate-cut",
        durationSec: 0.26,
        notes:
          "Respect analog cadence; keep scanline opacity below 0.12 so captions stay sharp.",
      },
      sfxPalette: {
        transitionCue: "click",
        emphasisCue: "thump",
        ambientBedMood: "warm-tape-lofi",
      },
    },

    "minimal-ballad": {
      id: "minimal-ballad",
      name: "Minimal Ballad",
      category: "music",
      essence:
        "Quiet twilight canvas with warm ivory typography, rose-gold highlights, generous breathing space, and unhurried camera drift.",
      antiPatterns: [
        "No rapid strobe flashes or aggressive zoom kicks",
        "No cluttered multi-panel HUD chrome",
        "No harsh digital scanlines",
      ],
      palette: {
        background: "#101218",
        surface: "#181B24",
        surfaceElevated: "#222633",
        ink: "#F3EFE6",
        inkMuted: "#A8A29E",
        accent: "#E2A08D",
        secondaryAccent: "#93C5FD",
        border: "rgba(243, 239, 230, 0.14)",
        captionHighlight: "#E2A08D",
        captionBg: "rgba(16, 18, 24, 0.78)",
      },
      typographyRoles: {
        display: "Cormorant Garamond, Georgia, serif",
        lyric: "Inter, system-ui, sans-serif",
        mono: "IBM Plex Mono, monospace",
        accentItalic: "Cormorant Garamond, Georgia, serif",
      },
      motion: {
        personality: "Premium",
        spring: {
          damping: 28,
          stiffness: 115,
          mass: 1.2,
          overshootClamping: true,
        },
        bezier: [0.4, 0, 0.2, 1],
        beatBreathSec: 0.55,
      },
      camera: {
        perspective: 1550,
        ambientFloat: {
          amplitudeX: 4,
          amplitudeY: 3,
          amplitudeRotateZ: 0.2,
          speed: 0.55,
        },
        motionBlur: {
          shutterAngle: 150,
          samples: 6,
          disabledInPreview: true,
        },
        beatRecoilScaleKick: 0.008,
      },
      surface: {
        grainOpacity: 0.035,
        grainFps: 10,
        vignetteOpacity: 0.42,
        scanlineOpacity: 0,
        gridOpacity: 0,
        gridStyle: "none",
      },
      transitionGrammar: {
        primary: "slow-drift-dissolve",
        secondary: "lyric-breath-fade",
        durationSec: 0.55,
        notes:
          "Allow 0.5s+ breathing room between lyric stanzas; prioritize emotional legibility.",
      },
      sfxPalette: {
        transitionCue: "whoosh",
        emphasisCue: "chime",
        ambientBedMood: "warm-acoustic-pad",
      },
    },
  };

/**
 * Retrieve one of the built-in curated video style presets by ID.
 */
export const getVideoStylePreset = (
  id: VideoStylePresetId,
): VideoStylePreset => {
  return VIDEO_STYLE_PRESETS[id];
};

/**
 * Create a derived style preset by applying deep-partial overrides onto a base preset.
 */
export const mergeCustomStylePreset = (
  baseOrId: VideoStylePreset | VideoStylePresetId,
  overrides: VideoStylePresetOverrides,
): VideoStylePreset => {
  const base =
    typeof baseOrId === "string" ? getVideoStylePreset(baseOrId) : baseOrId;

  const resolvedAmbientFloat =
    overrides.camera?.ambientFloat === undefined
      ? base.camera.ambientFloat
      : overrides.camera.ambientFloat === false
        ? false
        : base.camera.ambientFloat === false
          ? overrides.camera.ambientFloat
          : {
              ...base.camera.ambientFloat,
              ...overrides.camera.ambientFloat,
            };

  return {
    ...base,
    name: overrides.name ?? base.name,
    category: overrides.category ?? base.category,
    essence: overrides.essence ?? base.essence,
    antiPatterns: overrides.antiPatterns ?? base.antiPatterns,
    palette: {
      ...base.palette,
      ...overrides.palette,
    },
    typographyRoles: {
      ...base.typographyRoles,
      ...overrides.typographyRoles,
    },
    motion: {
      ...base.motion,
      ...overrides.motion,
      spring: {
        ...base.motion.spring,
        ...overrides.motion?.spring,
      },
    },
    camera: {
      ...base.camera,
      ...overrides.camera,
      ambientFloat: resolvedAmbientFloat,
      motionBlur: {
        ...base.camera.motionBlur,
        ...overrides.camera?.motionBlur,
      },
    },
    surface: {
      ...base.surface,
      ...overrides.surface,
    },
    transitionGrammar: {
      ...base.transitionGrammar,
      ...overrides.transitionGrammar,
    },
    sfxPalette: {
      ...base.sfxPalette,
      ...overrides.sfxPalette,
    },
  };
};
