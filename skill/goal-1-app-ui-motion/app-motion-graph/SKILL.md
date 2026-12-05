---
name: app-motion-graph
description: Slash-command workflow bundle for Goal 1 App UI Motion Graphics (9:16 Reels/TikTok or 16:9 widescreen) in Remotion. Use when invoking /app-motion-graph or building deterministic App UI promo, product reveal, or feature walkthrough videos in outputs/ from user-attached source path(s) and prompt.
argument-hint: "[9:16|16:9] <source-path...> [prompt]"
version: 1.0.0
---

# /app-motion-graph — App UI Motion Graphic (Goal 1)

Interpret `$ARGUMENTS` as the optional target aspect ratio (`9:16` -> `Goal1AppUiReels` `1080x1920`, or `16:9` -> `Goal1AppUiWide` `1920x1080`; default `9:16` unless widescreen/16:9 is specified), **explicitly attached source path(s)** provided manually by the user (single file, multiple files, or a detailed folder such as `references/<project>/<detail>`), and the product/motion brief.

**Strict No-Default-Path Rule (Anti-Hallucination):** Never assume or set a default source path, and never silently scan `references/` or `public/ui/` to guess input assets. If the user did not attach any source path (unless they explicitly ask for prompt-only generation with zero reference files) or if an attached path does not exist or cannot be read, **halt and ask the user to attach the exact source path(s)** (plus missing details such as app name, tagline, aspect ratio, or key CTA/metrics) before editing code.

## 1. Mandatory Skills to Load First

Before writing any code under `src/projects/<slug>/` (or editing starter templates when explicitly requested), read and follow all required Goal 1 and core Remotion skills in the repository:

1. **Goal 1 Orchestrator & Choreography Gate:**
   - `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md`
   - `skill/goal-1-app-ui-motion/app-ui-motion-generator/references/ui-choreography-checklist.md`
   - `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`
2. **Goal 1 Style Companions (load when prompt matches that style):**
   - `skill/goal-1-app-ui-motion/explainer-video/SKILL.md`
   - `skill/goal-1-app-ui-motion/wrapped-video/SKILL.md`
   - `skill/goal-1-app-ui-motion/diagram-animation/SKILL.md`
   - `skill/goal-1-app-ui-motion/whiteboard-animation/SKILL.md`
   - `skill/goal-1-app-ui-motion/isometric-animation/SKILL.md`
3. **Core Remotion Engineering Skills:**
   - `skill/shared-remotion/remotion-create/SKILL.md`
   - `skill/shared-remotion/remotion-markup/SKILL.md`
   - `skill/shared-remotion/remotion-elements/SKILL.md`
   - `skill/shared-remotion/remotion-interactivity/SKILL.md`
   - `skill/shared-remotion/remotion-studio/SKILL.md`
   - `skill/shared-remotion/remotion-render/SKILL.md`
   - `skill/shared-remotion/remotion-best-practices/SKILL.md`

## 2. Execution Workflow

### Step 1: Verify Skill Sync & Inspect Attached Source Path(s)

1. Verify mirrored workspace skills are synced:
   ```bash
   node scripts/sync-skills.mjs --check
   ```
   If missing or out of sync, run `npm run skills:sync` (or `npm run skills:sync:goal1`).
2. Inspect **only** the explicitly attached source path(s) (recursively if a directory is attached: screenshots, logos, screen recordings, `.md`/`.txt` briefs, `.json` specs/tokens). Keep the user's attached source folder (`references/...`) strictly **read-only**.
3. **Remotion runtime staging:** Because `staticFile()` serves only `public/`, selectively copy **only** visual media needed at runtime (framed closing device screenshot, logo, or muted `<Video>`) into `public/ui/<slug>/` (gitignored via `public/ui/*/`) and reference via `ui/<slug>/<file>`. Extract copy, palette, typography, and interaction flow directly into `src/projects/<slug>/` and props; never dump non-runtime docs into `public/ui/`.
4. Lock the design contract:
   - Brand palette sampled from the product UI (background, card surface, primary/secondary accents, high-contrast ink).
   - Explicit fonts loaded via `@remotion/google-fonts/*` with `fontVariantNumeric: "tabular-nums"` on KPI/stat counters.
   - 3–5 beat sheet (`establish -> pointer arrival -> zoom-to-click impact -> metric/state payoff -> closing CTA or framed device`).

### Step 2: Build Isolated Project in `src/projects/<slug>/` (Keep Git Clean)

1. Create per-project components, Zod schema, and `compositions.tsx` inside gitignored `src/projects/<slug>/` (exporting `ProjectCompositions: React.FC` with your `<Composition>` elements — auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`). Place any helper scripts (such as custom VO/TTS/SFX generators) in gitignored `scripts/local/`.
   - **Keep starter files clean:** Never edit tracked `src/Root.tsx` or starter `src/goal-1-app-ui/` unless the user explicitly asks to modify the starter template itself.
   - If running a quick prop-only override against the built-in `Goal1AppUiReels` / `Goal1AppUiWide` starters, pass `--props=./props.json` (gitignored) instead of editing `src/Root.tsx`.
2. Enforce anti-PPT & deterministic motion rules:
   - **Rebuild animatable UI:** Construct simplified, high-contrast React/HTML/CSS/SVG UI controls rather than Ken Burns panning/zooming a static screenshot. Raw captures staged under `public/ui/` belong only inside a framed closing device reveal or muted `<Video>` (`@remotion/media`), guarded by `referenceImageFile.trim().length > 0` so default renders never 404.
   - **Continuous world & copy cap:** Drive scene changes with camera push/pull and UI state morphing rather than fading `<section>` slides; keep at most 2 text tiers per beat.
   - **100% deterministic motion:** Compute every coordinate, scale, ripple, and counter purely from `useCurrentFrame()` and `useVideoConfig()` using clamped `interpolate()`, `spring()`, and `Easing.bezier()`. Zero CSS `transition`, CSS `@keyframes`, Tailwind `animate-*`, `setTimeout`, or unseeded `Math.random()`.
   - **Safe areas:** Keep critical UI, cursor click targets, and copy inside `x: 80..1000, y: 240..1560` on `1080x1920` (9:16) and `x: 120..1800, y: 100..980` on `1920x1080` (16:9).

### Step 3: Lint, Preview, Inspect Stills & Export MP4

1. **Static checks:**
   ```bash
   npm run lint
   npm run compositions
   ```
2. **Interactive Studio preview:** Launch `npm run dev` to scrub beats and verify props live.
3. **Render & visually inspect key stills (mandatory before MP4 export):**
   Ensure `outputs/` exists (Remotion auto-creates parent directories, or create it via `if not exist outputs mkdir outputs` on Windows CMD / `mkdir -p outputs` on macOS/Linux; users may also create `outputs/` manually beforehand). On Windows CMD, pass prop overrides via file (`--props=./props.json`), never single-quoted inline JSON.
   ```bash
   npx remotion still Goal1AppUiReels outputs/still-hook.png --frame=30
   npx remotion still Goal1AppUiReels outputs/still-click.png --frame=120
   npx remotion still Goal1AppUiReels outputs/still-end.png --frame=210
   ```
   Visually inspect every generated PNG for safe-area clearance, crisp font loading, contrast, and zero clipped or overlapping elements.
4. **Render cross-platform H.264 `yuv420p` MP4:**
   ```bash
   npx remotion render Goal1AppUiReels outputs/app-ui-reels.mp4 --codec=h264 --pixel-format=yuv420p
   ```
   (Use `Goal1AppUiWide` for `16:9`, or repository shortcuts `npm run render:goal1` / `npm run render:goal1:wide`, passing `--props=./props.json` when overriding props.)
5. **Verify output stream with `ffprobe`:**
   ```bash
   ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,duration -of default=noprint_wrappers=1 outputs/app-ui-reels.mp4
   ```
   Confirm `codec_name=h264`, `pix_fmt=yuv420p`, exact target resolution (`1080x1920` or `1920x1080`), and `30/1` frame rate.
