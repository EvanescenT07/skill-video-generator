---
name: app-ui-motion-generator
description: End-to-end Remotion workflow to turn user-supplied App UI screenshots or product references and a prompt into a choreographed, deterministic H.264 MP4 (9:16 Reels/TikTok or 16:9 widescreen).
version: 1.0.0
---

# App UI Motion Generator (Goal 1 Orchestrator)

Use this skill whenever a user provides an app screenshot, Figma export, screen recording, or product prompt and wants a polished UI promo, feature reveal, or walkthrough MP4 rendered in Remotion.

## Companion Skills to Load

Ensure repository skills are synced first (`npm run skills:sync` or `npm run skills:sync:goal1`). Pair this orchestrator with:

- **Motion direction & anti-PPT rules:** `bang-motion` (plus `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, or `isometric-animation` when the prompt calls for those styles).
- **Remotion engineering:** `remotion-create`, `remotion-markup`, `remotion-interactivity`, `remotion-studio`, `remotion-render`, `remotion-best-practices`.

## Target Repository Layout

- `references/` — Optional gitignored local root for user-managed source materials (organized per project/detail). Never assumed as a default path; inspect only path(s) explicitly attached by the user in the prompt.
- `public/ui/` — Remotion runtime static asset folder (`staticFile("ui/...")`); per-project subfolders `public/ui/<slug>/` are gitignored for selectively staged logos, framed device captures, or muted screen recordings.
- `src/projects/<slug>/` — Gitignored per-project generated components, schema, and `compositions.tsx` (auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`).
- `scripts/local/` — Gitignored folder for per-project helper scripts (e.g., VO/TTS/SFX generators).
- `src/goal-1-app-ui/` & `src/Root.tsx` — Tracked starter template (`Goal1AppUiReels` `1080x1920`, `Goal1AppUiWide` `1920x1080`, `30fps`); keep clean unless explicitly updating the starter.
- `outputs/` — Final rendered MP4s and verification stills (gitignored; users can create manually or let the skill/Remotion CLI create it automatically).

---

## End-to-End Pipeline

### Step 1: Inspect Attached Source Path(s) & Lock Design Contract

1. Require user-attached source path(s) with no default path; if no source path is attached (unless explicitly requesting prompt-only generation) or an attached path is missing/unreadable, **halt and ask the user to attach the exact path(s)** (anti-hallucination guard).
2. Inspect the attached file(s) or folder(s) read-only (recursively for directories: screenshots, logos, screen recordings, `.md`/`.txt` briefs, `.json` specs/tokens). Selectively copy **only** visual media needed by Remotion at runtime into `public/ui/<slug>/` (`staticFile("ui/<slug>/<file>")`).
3. Lock a compact production brief covering:
   - **Palette derived from the app:** background canvas, surface card, primary accent, secondary accent, and high-contrast ink tokens directly sampled from the user's UI. Avoid generic dark-neon defaults unless the app itself uses them.
   - **Typography:** load explicit families via `@remotion/google-fonts/*` matching the product's voice; apply `fontVariantNumeric: "tabular-nums"` on animated counters and KPIs.
   - **Format & target composition:** `Goal1AppUiReels` (`1080x1920`, 9:16 vertical) or `Goal1AppUiWide` (`1920x1080`, 16:9 widescreen) at `30fps`.
   - **Beat sheet (3–5 beats):** hook/establish -> cursor arrival & click -> zoomed UI state change -> outcome metric payoff -> closing CTA or device frame.

### Step 2: Rebuild Animatable UI Components in `src/projects/<slug>/`

Follow `bang-motion` anti-PPT rules alongside `remotion-create` and `remotion-markup`:

- **Rebuild, do not lazy-zoom:** Never animate a full-bleed static screenshot with Ken Burns pan/zoom as the core video. Reconstruct simplified, high-contrast, independently animatable React/HTML/CSS/SVG UI surfaces inside gitignored `src/projects/<slug>/` (navigation header, interactive card, toggle, chart bars, CTA button, toast/modal) and keep any helper scripts in `scripts/local/`. Keep tracked `src/goal-1-app-ui/` and `src/Root.tsx` unmodified unless explicitly asked to change the starter template.
- **Strict allowance for raw captures:** Raw user screenshots (`<CanvasImage src={staticFile("ui/<file>")} />` or `referenceImageFile`) are allowed **only** inside a closing device frame/mockup or as a muted `<Video>` (`@remotion/media`) screen recording framed inside an animated stage.
- **Anti-PPT structural discipline:**
  - Keep one continuous visual world driven by motivated camera movement rather than fading disconnected `<section>` slides in and out.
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
3. **Platform safe areas:**
   - **9:16 Vertical (`1080x1920`):** Keep all focal UI, headlines, and CTAs inside `x: [80..1000]` (clear `80px` left/right) and `y: [240..1560]` (clear top `240px` platform header and bottom `360px` Reels/TikTok caption/action chrome).
   - **16:9 Widescreen (`1920x1080`):** Keep focal UI and text inside `x: [120..1800]` and `y: [100..980]`.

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
4. **Visual still verification (mandatory before full render):** Ensure `outputs/` exists (created automatically by Remotion/the skill if missing, or created manually by the user beforehand), then render and inspect at least 3–4 beat frames (hook, pointer click/zoom, payoff state, closing frame):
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
6. **Verify output container:**
   ```bash
   ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,duration -of default=noprint_wrappers=1 outputs/app-ui-reels.mp4
   ```
   Confirm `codec_name=h264`, `pix_fmt=yuv420p`, exact dimensions (`1080x1920` or `1920x1080`), and `30/1` frame rate.
