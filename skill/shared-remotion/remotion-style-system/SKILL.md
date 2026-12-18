---
name: remotion-style-system
description: Clean-room MIT film-style preset system, SurfaceOverlay texture/vignette renderer, safe-area constants, and mandatory Style-Frame-First verification gate for deterministic Remotion videos.
version: 1.0.0
---

# Remotion Film-Style System & Style-Frame Gate (`remotion-style-system`)

Use this skill alongside Goal 1 (`/app-motion-graph`) and Goal 2 (`/music-vid-lyrics`) to anchor every generated Remotion composition in a **cohesive, typed visual direction** (`VideoStylePreset`), deterministic surface texture (`SurfaceOverlay`), platform safe-area bounds (`safe-area.ts`), and a **mandatory Style-Frame-First visual checkpoint** before authoring full scenes.

> **Remotion-Only Precedence:** All presets, surface overlays, transitions, and camera choreography compile strictly to deterministic Remotion React `.tsx` under `src/projects/<slug>/` (`useCurrentFrame()`, `spring()`, `interpolate()`, `CameraRig3D`). Never emit standalone `index.html`, GSAP timelines, CSS `transition`, CSS `@keyframes`, or `Math.random()`.

---

## Core Modules (`src/shared/`)

- `src/shared/styles/types.ts` — `VideoStylePreset`, `VideoStylePresetId`, `VideoStylePresetOverrides` (reusing `TypographyRoles` from `src/shared/typography.ts` and `CameraAmbientFloatConfig` / `CameraMotionBlurConfig` from `src/shared/CameraRig3D.tsx`).
- `src/shared/styles/presets.ts` — `VIDEO_STYLE_PRESETS`, `VIDEO_STYLE_PRESET_IDS`, `getVideoStylePreset(id)`, `mergeCustomStylePreset(baseId, overrides)`.
- `src/shared/styles/SurfaceOverlay.tsx` — Deterministic `<SurfaceOverlay preset={preset} />` rendering frame-stepped SVG `<feTurbulence>` film grain (`grainFps`), optical radial vignette, optional CRT scanlines, and optional dot/line grid (zero `Math.random()`, zero CSS animations).
- `src/shared/styles/index.ts` — Barrel re-exports for `types`, `presets`, and `SurfaceOverlay`.
- `src/shared/safe-area.ts` — `SAFE_AREA_9_16`, `SAFE_AREA_16_9`, `SAFE_AREA_1_1`, and `getSafeAreaForDimensions(width, height)`.

---

## 8 Curated Clean-Room Presets (`VideoStylePresetId`)

Pick the preset closest to the user's brief and brand palette, or fork one with `mergeCustomStylePreset()`:

| Preset ID | Category | Visual & Motion Character | Typical Use Case |
| :--- | :--- | :--- | :--- |
| **`dark-tech-keynote`** | `universal` | Deep obsidian canvas, razor-sharp hairline borders, high-contrast cyan/indigo accents, crisp `Corporate`/`Energetic` spring curves | SaaS launches, developer tools, AI dashboards, keynote reveals |
| **`swiss-editorial`** | `marketing` | Warm paper off-white, bold ink typography, structured hairline grid, disciplined snap pacing | Editorial explainers, fintech trust stories, case studies |
| **`clean-product-stage`** | `marketing` | Soft studio light stage, elevated frosted cards, gentle `Premium` easing, tactile shadow depth | Consumer apps, e-commerce, B2B UI walkthroughs |
| **`data-story`** | `reels` | Crisp high-legibility slate, tabular KPI focus, clean metric callouts, calm ambient camera drift | Growth recaps, analytics reels, wrapped summaries |
| **`kinetic-flash`** | `reels` | High-contrast punchy accents, tight spring snap, snappy whip-pan camera energy | Short-form hooks, social promos, rapid feature bursts |
| **`neon-synth`** | `music` | Midnight indigo stage, luminous magenta/cyan accents, subtle grid + beat recoil kick | Electronic/synth music videos, gaming reels, dark UI promos |
| **`retro-film-crt`** | `music` | Warm phosphor/halide contrast, stepped film grain + subtle scanlines, organic drift | Lo-fi/indie music videos, nostalgia edits, analog promos |
| **`minimal-ballad`** | `music` | Quiet dark matte stage, generous negative space, slow lyrical camera breathing, soft vignette | Acoustic/vocal ballads, poetic lyric videos, calm openers |

---

## Custom Brand Style Recipe (`src/projects/_styles/<brand>.ts`)

When the user supplies brand colors, fonts, or mood guidelines, **never mutate `src/shared/styles/presets.ts`** for one-off client branding. Instead, create a gitignored project style module under `src/projects/_styles/<brand>.ts` (or `src/projects/<slug>/style.ts`) using `mergeCustomStylePreset()`:

```ts
import {
  mergeCustomStylePreset,
  type VideoStylePreset,
} from "../../shared/styles";

export const brandStyle: VideoStylePreset = mergeCustomStylePreset(
  "dark-tech-keynote",
  {
    name: "Acme Cloud Keynote",
    palette: {
      background: "#0B1020",
      surface: "#121A30",
      accent: "#38BDF8",
      secondaryAccent: "#A855F7",
    },
    typographyRoles: {
      display: "Space Grotesk",
      lyric: "Inter",
      mono: "JetBrains Mono",
      accentItalic: "Instrument Serif",
    },
    surface: {
      grainOpacity: 0.035,
      vignetteOpacity: 0.38,
    },
  },
);
```

Always check foreground-to-background contrast so body copy and captions remain crisp against `palette.surface` and `palette.background`.

---

## Mandatory Style-Frame-First Gate (Before Full Scene Authoring)

Do **not** author 5–8 scenes blindly before confirming the visual look. Follow this two-stage checkpoint:

1. **Stage 1 — Lock Preset & Render Style Frame:**
   - Select or fork a `VideoStylePreset`, wire fonts (`src/shared/typography.ts` or `@remotion/google-fonts/*`), `CameraRig3D`, `<SurfaceOverlay preset={preset} />`, and build the **single most representative beat** (typically the primary UI/lyric hero moment inside `src/projects/<slug>/`).
   - Ensure `outputs/` exists, run `npm run lint`, and render **1 style-frame PNG**:
     ```cmd
     npx remotion still <ProjectCompositionId> outputs\style-frame.png --frame=<RepresentativeFrame>
     ```
2. **Stage 2 — Inspect & Approve Before Expanding:**
   - Visually inspect `outputs\style-frame.png` (using image inspection) for:
     - Palette harmony, contrast, and zero clipped highlights or muddy darks.
     - Crisp font loading (no system Arial/Times fallback).
     - Grain/vignette/scanlines subtlety (texture supports typography, never obscures it).
     - Safe-area clearance against `SAFE_AREA_9_16` / `SAFE_AREA_16_9`.
   - Fix any visual defects on the style frame **first**, then build out the remaining scenes and transitions cleanly.

---

## Medium-Native Transitions, Pacing & Safe Areas

- **Continuous world over fade slides:** Transition between beats using camera push/pull, `CameraRig3D` whip-pans (`waypoints` + `easingBezier`), spatial pan-overs, or UI state morphs guided by `preset.transitionGrammar` and `preset.motion` (`spring` / `bezier`). Avoid repetitive fade-to-black cuts between every beat.
- **Breath pause pacing:** Leave `preset.motion.beatBreathSec` (typically `0.25s–0.45s`) of visual settle room after major hook reveals or headline locks so viewers can read before the next camera move begins.
- **3-layer audio balance (when audio is used):** Pair spoken narration (or music track) with an ambient bed and subtle beat-locked foley (`preset.sfxPalette`) mixed via `scripts/mix-audio.py` so every major visual impact has an acoustic anchor.
- **Strict safe-area bounds (`src/shared/safe-area.ts`):**
  - **9:16 (`1080x1920`):** `SAFE_AREA_9_16` -> `x: 80..1000` (`920px` wide), `y: 240..1560` (`1320px` tall).
  - **16:9 (`1920x1080`):** `SAFE_AREA_16_9` -> `x: 120..1800` (`1680px` wide), `y: 100..980` (`880px` tall).
  - **1:1 (`1080x1080`):** `SAFE_AREA_1_1` -> `x: 80..1000` (`920px` wide), `y: 120..960` (`840px` tall).
  - Use `getSafeAreaForDimensions(width, height)` inside responsive layouts so peak camera recoil and captions never bleed into platform chrome.
