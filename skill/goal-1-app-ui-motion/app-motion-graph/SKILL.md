---
name: app-motion-graph
description: Slash-command workflow bundle for Goal 1 App UI Motion Graphics (9:16 Reels/TikTok or 16:9 widescreen) in Remotion. Use when invoking /app-motion-graph or building deterministic App UI promo, product reveal, or feature walkthrough videos in outputs/ from user-attached source path(s) and prompt.
argument-hint: "[9:16|16:9] [30fps|60fps|120fps] <source-path...> [prompt]"
version: 1.2.0
---

# /app-motion-graph — App UI Motion Graphic (Goal 1)

Interpret `$ARGUMENTS` as the optional target aspect ratio (`9:16` -> `Goal1AppUiReels` `1080x1920`, or `16:9` -> `Goal1AppUiWide` `1920x1080`; default `9:16` unless widescreen/16:9 is specified), optional frame rate (`30fps` default for Goal 1, or `60fps` / `120fps` when requested; note `120fps` incurs 4x render cost vs `30fps` and social platforms transcode uploads down to `60fps`), **explicitly attached source path(s)** provided manually by the user (single file, multiple files, or a detailed folder such as `references/<project>/<detail>`), and the product/motion brief (including any `font:` specification).

**Strict No-Default-Path Rule (Anti-Hallucination):** Never assume or set a default source path, and never silently scan `references/` or `public/ui/` to guess input assets. If the user did not attach any source path (unless they explicitly ask for prompt-only generation with zero reference files) or if an attached path does not exist or cannot be read, **halt and ask the user to attach the exact source path(s)** (plus missing details such as app name, tagline, aspect ratio, or key CTA/metrics) before editing code.

**Strict Remotion-Only Precedence Rule:** All Goal 1 deliverables MUST be deterministic Remotion React `.tsx` modules inside gitignored `src/projects/<slug>/` driven exclusively by `useCurrentFrame()`, `spring()`, and `interpolate()`. Bundled companion skills (`motion-design`, `bang-motion`, `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`) supply choreography, pacing, timing, easing, and anti-PPT design guidance **ONLY** — NEVER generate standalone `index.html`, GSAP timelines, or CSS `@keyframes`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.

## 1. Mandatory Skills to Load First

Before writing any code under `src/projects/<slug>/` (or editing starter templates when explicitly requested), read and follow all required Goal 1 and core Remotion skills in the repository:

1. **Goal 1 Orchestrator & Choreography Gate:**
   - `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md`
   - `skill/goal-1-app-ui-motion/app-ui-motion-generator/references/ui-choreography-checklist.md`
   - `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`
   - `skill/shared-remotion/motion-design/SKILL.md` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy translated into Remotion ONLY — never Creator MCP)
   - `skill/shared-remotion/remotion-style-system/SKILL.md` (`VideoStylePreset`, `SurfaceOverlay`, `src/shared/safe-area.ts`, and mandatory Style-Frame-First gate)
   - `skill/shared-remotion/remotion-voiceover/SKILL.md` (optional — load whenever narration, word-synced captions, or mixed foley SFX/BGM are requested; includes `kokorottsai.com` security warning and EN/ID provider routing)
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
   - `skill/shared-remotion/remotion-captions/SKILL.md` (when displaying `@remotion/captions` subtitles via `src/shared/CaptionsOverlay.tsx`)
   - `skill/shared-remotion/remotion-best-practices/SKILL.md`

## 2. Execution Workflow

### Step 1: Verify Skill Sync & Inspect Attached Source Path(s)

1. Verify mirrored workspace skills are synced:
   ```bash
   node scripts/sync-skills.mjs --check
   ```
   If missing or out of sync, run `npm run skills:sync` (or `npm run skills:sync:goal1`).
2. Inspect **only** the explicitly attached source path(s) (recursively if a directory is attached: screenshots, logos, screen recordings, `.md`/`.txt` briefs, `.json` specs/tokens). Keep the user's attached source folder (`references/...`) strictly **read-only**.
3. **Remotion runtime staging:** Because `staticFile()` serves only `public/`, selectively copy **only** visual media needed at runtime (framed closing device screenshot, logo, or muted `<Video>`) into `public/ui/<slug>/` (gitignored via `public/ui/*/`) and reference via `ui/<slug>/<file>`. If the user provides custom `.ttf`/`.otf`/`.woff2` font files, stage them into gitignored `public/fonts/<slug>/` (`staticFile("fonts/<slug>/<file>")`). Extract copy, palette, typography, and interaction flow directly into `src/projects/<slug>/` and props; never dump non-runtime docs into `public/ui/`.
4. Lock the design contract:
   - **Style preset (`VideoStylePreset`):** Choose one of the 8 curated presets in `src/shared/styles/presets.ts` (`getVideoStylePreset()`) or fork a brand-matched preset via `mergeCustomStylePreset()` in gitignored `src/projects/_styles/<brand>.ts` (or `src/projects/<slug>/style.ts`) sampling palette tokens from the product UI. Layer `<SurfaceOverlay preset={stylePreset} />` for subtle deterministic grain/vignette polish.
   - **Flexible Typography Contract:** Honor any `font:` specified in the user prompt across roles (`display`, `body`, `mono`, `italic`) via `@remotion/google-fonts/<PascalCase>` or custom `.ttf`/`.otf`/`.woff2` staged in `public/fonts/<slug>/` via `@remotion/fonts` (`loadLocalFontSpec()` from `src/shared/typography.ts`). Apply `fontVariantNumeric: "tabular-nums"` on KPI/stat counters.
   - **Frame rate & camera staging:** Default to `30fps` (`60fps` or `120fps` when requested), scaling all keyframe timings from seconds (`Math.round(sec * fps)` / `useVideoConfig().fps`). Use optional `src/shared/CameraRig3D.tsx` + `<HtmlInCanvasMotionBlur>` (`@remotion/motion-blur`) for smooth whip-pans and 2.5D/3D stage motion.
   - 3–5 beat sheet (`establish -> pointer arrival -> zoom-to-click impact -> metric/state payoff -> closing CTA or framed device`).
5. **Optional Voiceover, Captions & Audio Mix (`remotion-voiceover`):**
   - If the prompt asks for narration, captions, or SFX/BGM, author a beat script JSON (`scripts/local/<slug>-beats.json`) and run:
     ```cmd
     python scripts/generate-vo.py --script scripts/local/<slug>-beats.json --slug <slug> --provider <kokoro|edge|elevenlabs> --lang <en-us|id-id> --fps <30|60|120>
     node scripts/validate-captions.mjs --captions src/projects/<slug>/vo-captions.json --timeline src/projects/<slug>/vo-timeline.json --aspect <9:16|16:9>
     python scripts/mix-audio.py --vo public/audio/<slug>/vo.mp3 --timeline src/projects/<slug>/vo-timeline.json --synth-bed-bpm 112 --out public/audio/<slug>/master.mp3
     ```
   - Use `kokoro` for offline English (`en-us`/`en-gb`, CPU/CUDA only — never DirectML `dml`) and `edge` (`--voice id-ID-ArdiNeural`) or `elevenlabs` for Indonesian (`id-id`); **never use `kokorottsai.com` or `kokorotts.net`**. Drive composition length from `getVoTotalFrames(voTimeline, fps)` (`src/shared/vo-timeline.ts`) and render captions with `<CaptionsOverlay>` (`src/shared/CaptionsOverlay.tsx`).

### Step 2: Build Isolated Project in `src/projects/<slug>/` (Keep Git Clean)

1. Create per-project components, Zod schema, and `compositions.tsx` inside gitignored `src/projects/<slug>/` (exporting `ProjectCompositions: React.FC` with your `<Composition>` elements — auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`). Place any helper scripts (such as custom VO/TTS/SFX generators) in gitignored `scripts/local/`.
   - **Keep starter files clean:** Never edit tracked `src/Root.tsx` or starter `src/goal-1-app-ui/` unless the user explicitly asks to modify the starter template itself.
   - If running a quick prop-only override against the built-in `Goal1AppUiReels` / `Goal1AppUiWide` starters, pass `--props=./props.json` (gitignored) instead of editing `src/Root.tsx`.
2. Enforce anti-PPT & deterministic Remotion-only motion rules:
   - **Strict Remotion-Only Output:** Every visual scene, UI card, cursor, transition, and camera move must live in Remotion React `.tsx` under `src/projects/<slug>/` (never standalone `index.html`, GSAP, or CSS `@keyframes`). Companion skills guide choreography and pacing only.
   - **Rebuild animatable UI:** Construct simplified, high-contrast React/HTML/CSS/SVG UI controls rather than Ken Burns panning/zooming a static screenshot. Raw captures staged under `public/ui/` belong only inside a framed closing device reveal or muted `<Video>` (`@remotion/media`), guarded by `referenceImageFile.trim().length > 0` so default renders never 404.
   - **Continuous world, 3D stage & copy cap:** Drive scene changes with camera push/pull, multi-pane whip-pans (`src/shared/CameraRig3D.tsx` + optional `<HtmlInCanvasMotionBlur>` from `@remotion/motion-blur`), and UI state morphing rather than fading `<section>` slides; keep at most 2 text tiers per beat.
   - **100% deterministic motion:** Compute every coordinate, scale, ripple, and counter purely from `useCurrentFrame()` and `useVideoConfig()` (`fps`, `width`, `height`) using clamped `interpolate()`, `spring()`, and `Easing.bezier()` so motion speed stays identical across `30 | 60 | 120 fps`. Zero CSS `transition`, CSS `@keyframes`, Tailwind `animate-*`, `setTimeout`, or unseeded `Math.random()`.
   - **Safe areas:** Use `SAFE_AREA_9_16` / `SAFE_AREA_16_9` / `getSafeAreaForDimensions(width, height)` from `src/shared/safe-area.ts` so critical UI, cursor click targets, captions (`CaptionsOverlay`), and copy stay inside `x: 80..1000, y: 240..1560` on `1080x1920` (9:16) and `x: 120..1800, y: 100..980` on `1920x1080` (16:9).
   - **Style-Frame-First Gate (`remotion-style-system`):** Author the primary hero beat first, run `npm run lint`, render `npx remotion still <ProjectCompositionId> outputs/style-frame.png --frame=<N>`, and visually inspect contrast, font loading, grain/vignette subtlety, and safe-area margins **before** building the remaining scenes.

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
5. **Verify output stream with `ffprobe` (and `volumedetect` when audio is included):**
   ```bash
   ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,pix_fmt,duration -of default=noprint_wrappers=1 outputs/app-ui-reels.mp4
   ```
   Confirm `codec_name=h264`, `pix_fmt=yuv420p`, exact dimensions (`1080x1920` or `1920x1080`), and target frame rate (`30/1` default, or `60/1` / `120/1` if requested). If VO/BGM/SFX audio is muxed, also verify audible non-clipping audio (`aac`, `48000` Hz, stereo, `max_volume > -12 dB`):
   ```cmd
   ffmpeg -i outputs\app-ui-reels.mp4 -af volumedetect -f null NUL
   ```
