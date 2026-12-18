---
name: app-ui-motion-generator
description: End-to-end Remotion workflow to turn user-supplied App UI screenshots or product references and a prompt into a choreographed, deterministic H.264 MP4 (9:16 Reels/TikTok or 16:9 widescreen).
version: 1.2.0
---

# App UI Motion Generator (Goal 1 Orchestrator)

Use this skill whenever a user provides an app screenshot, Figma export, screen recording, or product prompt and wants a polished UI promo, feature reveal, or walkthrough MP4 rendered in Remotion.

**Strict Remotion-Only Precedence Rule:** All Goal 1 deliverables MUST be deterministic Remotion React `.tsx` files inside gitignored `src/projects/<slug>/` (`useCurrentFrame()`, `spring()`, `interpolate()`). Bundled companions (`motion-design`, `bang-motion`, `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`) are choreography, pacing, timing, easing, and anti-PPT design guidance **ONLY** — NEVER generate standalone `index.html`, GSAP, or CSS `@keyframes`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.

## Companion Skills to Load

Ensure repository skills are synced first (`npm run skills:sync` or `npm run skills:sync:goal1`). Pair this orchestrator with:

- **Motion direction, style presets & anti-PPT guidance (principles only, never HTML/GSAP or Creator MCP output):** `motion-design`, `bang-motion`, and `remotion-style-system` (`VideoStylePreset`, `SurfaceOverlay`, `src/shared/safe-area.ts`, Style-Frame-First gate), plus `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, or `isometric-animation` when the prompt calls for those styles.
- **Optional Voiceover, Captions & Audio Mix:** `remotion-voiceover` + `remotion-captions` whenever narration, word-synced captions, or mixed foley SFX/BGM are requested (`scripts/generate-vo.py`, `scripts/mix-audio.py`, `scripts/validate-captions.mjs`, `src/shared/CaptionsOverlay.tsx`, `src/shared/vo-timeline.ts`).
- **Remotion engineering:** `remotion-create`, `remotion-markup`, `remotion-interactivity`, `remotion-studio`, `remotion-render`, `remotion-best-practices`.

## Target Repository Layout

- `references/` — Optional gitignored local root for user-managed source materials (organized per project/detail). Never assumed as a default path; inspect only path(s) explicitly attached by the user in the prompt.
- `public/ui/` — Remotion runtime static asset folder (`staticFile("ui/...")`); per-project subfolders `public/ui/<slug>/` are gitignored for selectively staged logos, framed device captures, or muted screen recordings.
- `public/audio/` — Gitignored runtime audio folder (`public/audio/<slug>/vo.mp3`, `master.mp3`) when VO/BGM/SFX is generated.
- `public/fonts/` — Gitignored local font staging folder (`public/fonts/<slug>/`) for custom `.ttf`/`.otf`/`.woff2` files loaded via `@remotion/fonts` (`src/shared/typography.ts` `loadLocalFontSpec()`).
- `src/shared/` — Reusable shared Remotion primitives (`CameraRig3D.tsx` for smooth 2.5D/3D camera sweeps + optional `<HtmlInCanvasMotionBlur>`, `typography.ts` for font role loading + `TABULAR_NUMS_STYLE`, `safe-area.ts` bounds helpers, `styles/` for `VideoStylePreset` + `<SurfaceOverlay>`, `vo-timeline.ts`, and `CaptionsOverlay.tsx`).
- `scripts/` — Optional VO & caption helpers (`generate-vo.py`, `mix-audio.py`, `validate-captions.mjs`, `tts_providers/`, `requirements-vo.txt`).
- `src/projects/<slug>/` — Gitignored per-project generated components, schema, optional `vo-captions.json` / `vo-timeline.json` / custom style, and `compositions.tsx` (auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`).
- `scripts/local/` — Gitignored folder for per-project helper scripts (e.g., VO/TTS/SFX generators).
- `src/goal-1-app-ui/` & `src/Root.tsx` — Tracked starter template (`Goal1AppUiReels` `1080x1920`, `Goal1AppUiWide` `1920x1080`, `30fps`); keep clean unless explicitly updating the starter.
- `outputs/` — Final rendered MP4s and verification stills (gitignored; users can create manually or let the skill/Remotion CLI create it automatically).

---

## End-to-End Pipeline

### Step 1: Inspect Attached Source Path(s) & Lock Design Contract

1. Require user-attached source path(s) with no default path; if no source path is attached (unless explicitly requesting prompt-only generation) or an attached path is missing/unreadable, **halt and ask the user to attach the exact path(s)** (anti-hallucination guard).
2. Inspect the attached file(s) or folder(s) read-only (recursively for directories: screenshots, logos, screen recordings, `.md`/`.txt` briefs, `.json` specs/tokens). Selectively copy **only** visual media needed by Remotion at runtime into `public/ui/<slug>/` (`staticFile("ui/<slug>/<file>")`).
3. Lock a compact production brief covering:
   - **Style preset & palette derived from the app (`remotion-style-system`):** Pick a baseline `VideoStylePreset` (`getVideoStylePreset()` in `src/shared/styles/presets.ts`) or fork one with `mergeCustomStylePreset()` in gitignored `src/projects/_styles/<brand>.ts` using background, surface, primary/secondary accent, and high-contrast ink tokens sampled directly from the user's UI. Layer `<SurfaceOverlay preset={stylePreset} />` for deterministic grain/vignette polish.
   - **Flexible Typography Contract:** Honor any `font:` specified in the user prompt across roles (`display`, `body`, `mono`, `italic`) via `@remotion/google-fonts/<PascalCase>` or custom `.ttf`/`.otf`/`.woff2` staged into gitignored `public/fonts/<slug>/` via `@remotion/fonts` (`loadLocalFontSpec()` from `src/shared/typography.ts`). Apply `fontVariantNumeric: "tabular-nums"` on animated counters and KPIs.
   - **Format, target composition & flexible FPS:** `Goal1AppUiReels` (`1080x1920`, 9:16 vertical) or `Goal1AppUiWide` (`1920x1080`, 16:9 widescreen) at `30fps` default (`60fps` or `120fps` when requested; note `120fps` has 4x render cost vs `30fps` and social platforms transcode uploads down to `60fps`). Compute motion from seconds and `useVideoConfig().fps` so pacing stays identical across frame rates.
   - **Beat sheet (3–5 beats):** hook/establish -> cursor arrival & click -> zoomed UI state change -> outcome metric payoff -> closing CTA or device frame.
   - **Optional VO + Captions + Audio Mix (`remotion-voiceover`):** When narration/captions/SFX are requested, run `scripts/generate-vo.py` (`kokoro` offline for English, `edge` or `elevenlabs` for Indonesian `id-id` — never `kokorottsai.com`), verify with `scripts/validate-captions.mjs`, and mix foley + ducked BGM via `scripts/mix-audio.py` -> `public/audio/<slug>/master.mp3`. Drive composition duration with `getVoTotalFrames(voTimeline, fps)` (`src/shared/vo-timeline.ts`) and render captions via `<CaptionsOverlay>` (`src/shared/CaptionsOverlay.tsx`).

### Step 2: Rebuild Animatable UI Components in `src/projects/<slug>/`

Follow `motion-design` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy) and `bang-motion` anti-PPT rules (choreography/pacing guidance only — output strictly Remotion `.tsx`, never `index.html`/GSAP/CSS `@keyframes` and never redirect MP4 export to LottieFiles Creator MCP) alongside `remotion-create` and `remotion-markup`:

- **Rebuild, do not lazy-zoom:** Never animate a full-bleed static screenshot with Ken Burns pan/zoom as the core video. Reconstruct simplified, high-contrast, independently animatable React/HTML/CSS/SVG UI surfaces inside gitignored `src/projects/<slug>/` (navigation header, interactive card, toggle, chart bars, CTA button, toast/modal) and keep any helper scripts in `scripts/local/`. Keep tracked `src/goal-1-app-ui/` and `src/Root.tsx` unmodified unless explicitly asked to change the starter template.
- **Strict allowance for raw captures:** Raw user screenshots (`<CanvasImage src={staticFile("ui/<file>")} />` or `referenceImageFile`) are allowed **only** inside a closing device frame/mockup or as a muted `<Video>` (`@remotion/media`) screen recording framed inside an animated stage.
- **Anti-PPT structural discipline:**
  - Keep one continuous visual world driven by motivated camera movement (optionally using `src/shared/CameraRig3D.tsx` + `<HtmlInCanvasMotionBlur>` from `@remotion/motion-blur` for smooth whip-pans and 3D stage motion) rather than fading disconnected `<section>` slides in and out.
  - Limit copy to at most **two text tiers per beat** (one focal headline or metric + one concise label). Do not stack eyebrow + title + body paragraph + badge lists.
  - Keep `useCurrentFrame()` inside the smallest animated leaf component so static layout layers do not re-render unnecessarily.

### Step 3: Deterministic Camera Zoom-to-Click Choreography & Safe Areas

1. **100% deterministic motion:** Drive all coordinates, opacity, camera scale, pointer travel, click ripples, and number roll-ups purely from `useCurrentFrame()` and `useVideoConfig()` (`fps`, `width`, `height`) using `interpolate()` (clamped on both sides) and `spring()` / `Easing.bezier()`.
   - Never use CSS `transition`, CSS `@keyframes`, Tailwind animation classes, `setTimeout`, or unseeded `Math.random()`.
   - Prefer CSS `scale`, `translate`, and `rotate` properties over concatenated `transform` strings per `remotion-markup`.
2. **Zoom-to-click sequence:**
   - Glide a crisp vector pointer into frame along an eased curve toward the target interactive control.
   - On contact frame: compress button scale (`1.0 -> 0.94 -> 1.0`), emit a radial click ripple, and mutate the UI state (active toggle, chart lift, metric count-up, status pill flip).
   - Coordinate camera framing (`1.0x -> 1.35x–1.75x`) focused on the target control during the click, then smoothly widen to reveal the updated dashboard state.
3. **Platform safe areas (`src/shared/safe-area.ts`):**
   - **9:16 Vertical (`1080x1920`):** `SAFE_AREA_9_16` — keep all focal UI, headlines, captions (`CaptionsOverlay`), and CTAs inside `x: [80..1000]` (clear `80px` left/right) and `y: [240..1560]` (clear top `240px` platform header and bottom `360px` Reels/TikTok caption/action chrome).
   - **16:9 Widescreen (`1920x1080`):** `SAFE_AREA_16_9` — keep focal UI and text inside `x: [120..1800]` and `y: [100..980]`.
   - Use `getSafeAreaForDimensions(width, height)` for aspect-agnostic layouts.

See [references/ui-choreography-checklist.md](references/ui-choreography-checklist.md) for the full pre-render audit.

### Step 4: Register Schema, Preview, Inspect Stills & Render MP4

1. **Local schema & auto-discovered registration (`src/projects/<slug>/compositions.tsx`):**
   - Define `zod` props in `src/projects/<slug>/schema.ts` matching configurable copy, colors, metrics, and optional `referenceImageFile` (default `""` and conditionally rendered only when non-empty so default previews never 404).
   - Export `ProjectCompositions: React.FC` from `src/projects/<slug>/compositions.tsx` with `<Composition>` entries (`schema` + `defaultProps`). `src/Root.tsx` auto-discovers it without dirtying Git. (If running prop-only overrides on `Goal1AppUiReels` / `Goal1AppUiWide`, pass `--props=./props.json`.)
2. **Static validation:**
   ```bash
   npm run lint
   npx remotion compositions
   ```
3. **Interactive preview:** Launch Remotion Studio so the user can scrub the timeline and live-edit props:
   ```bash
   npm run dev
   ```
4. **Style-Frame-First & Beat Still Verification (mandatory before full render):**
   - **Style-Frame-First Gate:** Build the primary hero beat first, run `npm run lint`, render `npx remotion still <CompositionId> outputs/style-frame.png --frame=<N>`, and visually inspect palette contrast, font loading, `<SurfaceOverlay>` subtlety, and safe-area margins **before** authoring all remaining scenes.
   - Ensure `outputs/` exists (created automatically by Remotion/the skill if missing, or created manually by the user beforehand), then render and inspect at least 3–4 beat frames (hook, pointer click/zoom, payoff state, closing frame):
   ```bash
   npx remotion still Goal1AppUiReels outputs/still-hook.png --frame=30
   npx remotion still Goal1AppUiReels outputs/still-click.png --frame=120
   npx remotion still Goal1AppUiReels outputs/still-end.png --frame=210
   ```
   Confirm safe-area clearance, crisp font loading, contrast, and clean alignment on every still before exporting video.
5. **Render final H.264 MP4:**
   ```bash
   npx remotion render Goal1AppUiReels outputs/app-ui-reels.mp4 --pixel-format=yuv420p
   ```
   Or use repository shortcuts:
   - `npm run render:goal1` (`Goal1AppUiReels` -> `outputs/goal1-app-ui-reels.mp4`)
   - `npm run render:goal1:wide` (`Goal1AppUiWide` -> `outputs/goal1-app-ui-wide.mp4`)
   - When passing custom props on Windows CMD, use a file (`--props=./props.json`) instead of single-quoted inline JSON.
6. **Verify output container (and audio loudness if muxed):**
   ```bash
   ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,duration -of default=noprint_wrappers=1 outputs/app-ui-reels.mp4
   ```
   Confirm `codec_name=h264`, `pix_fmt=yuv420p`, exact dimensions (`1080x1920` or `1920x1080`), and target frame rate (`30/1` default, or `60/1` / `120/1` when requested). If VO/BGM/SFX audio is present, also confirm `aac`, `48000` Hz, `2` channels, and audible non-clipping levels (`max_volume > -12 dB`):
   ```cmd
   ffmpeg -i outputs\app-ui-reels.mp4 -af volumedetect -f null NUL
   ```
