# Agent Bootstrap Guide (`AGENT_START.md`)

Read this file first when opening `skill-video-gen` as an AI coding agent.

## 1. Environment Setup (Run First)

```bash
npm install
npm run skills:sync
node scripts/sync-skills.mjs --check
```

- `npm run skills:sync` populates `.agents/skills/` and `.claude/skills/` from `skill/` (`27` skills across 3 groups: `17` shared + `8` Goal 1 + `2` Goal 2).
- Narrow sync options: `npm run skills:sync:goal1` (`25` skills) or `npm run skills:sync:goal2` (`19` skills).
- After `npm run skills:sync`, type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly in **Claude Code**, **Antigravity**, **Codex**, or **Cursor**.
- For Goal 2 audio analysis (`scripts/analyze-audio.py`), verify `ffmpeg -version`, `ffprobe -version`, and install Python DSP packages:
  ```bash
  pip install -r scripts/requirements-audio.txt
  ```
- For optional voiceover TTS, word-synced `@remotion/captions`, and foley/BGM mixing (`scripts/generate-vo.py`, `scripts/mix-audio.py`, `scripts/validate-captions.mjs`), install optional Python VO dependencies (or run `scripts\setup.cmd --with-vo` / `./scripts/setup.sh --with-vo`):
  ```bash
  pip install -r scripts/requirements-vo.txt
  ```

## 2. Choose Goal & Load Required Skills

### Goal 1 — App UI Motion Graphic (9:16 Reels or 16:9 Wide)

Slash-command entry bundle: `/app-motion-graph` (`skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md`).

Load these skills before generating a Goal 1 project under `src/projects/<slug>/` (keep starter `src/goal-1-app-ui/` and `src/Root.tsx` clean unless explicitly updating the starter):

1. `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md` (slash-command bundle)
2. `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` (+ `references/ui-choreography-checklist.md`)
3. `skill/goal-1-app-ui-motion/bang-motion/SKILL.md` (anti-PPT choreography rules)
4. `skill/shared-remotion/motion-design/SKILL.md` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy — translated strictly to Remotion; never Creator MCP)
5. Relevant style skill from `skill/goal-1-app-ui-motion/` (`explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`)
6. Style system, optional voiceover & core Remotion skills in `skill/shared-remotion/`:
   - `remotion-style-system` (`src/shared/styles/` `VideoStylePreset` + `<SurfaceOverlay>`, `src/shared/safe-area.ts`, mandatory Style-Frame-First `npx remotion still` gate)
   - `remotion-voiceover` + `remotion-captions` *(optional when narration/captions/SFX requested: `scripts/generate-vo.py`, `scripts/mix-audio.py`, `scripts/validate-captions.mjs`, `src/shared/CaptionsOverlay.tsx`, `src/shared/vo-timeline.ts`, `@remotion/captions`)*
   - `remotion-create`, `remotion-markup`, `remotion-elements`, `remotion-interactivity`, `remotion-studio`, `remotion-render`, `remotion-best-practices`

Target starter compositions: `Goal1AppUiReels` (`1080x1920`, `30fps`) and `Goal1AppUiWide` (`1920x1080`, `30fps`). Generated Goal 1 projects support `30 | 60 | 120 fps` (`30fps` default, or `60`/`120fps` when requested), optional smooth 2.5D/3D camera pans via `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`, and custom `font:` roles via `@remotion/google-fonts/*` or local fonts in `public/fonts/<slug>/` (`src/shared/typography.ts`).

> **Strict Remotion-Only Precedence (Goal 1):** All Goal 1 deliverables MUST be deterministic Remotion React `.tsx` inside gitignored `src/projects/<slug>/` (`useCurrentFrame()`, `spring()`, `interpolate()`). Companion skills (`motion-design`, `bang-motion`, `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`) supply choreography, pacing, timing, easing, and anti-PPT principles ONLY — NEVER generate standalone `index.html`, GSAP timelines, or CSS `@keyframes`, and NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.

### Goal 2 — Beat-Synced Music Video (9:16 Default or Custom Aspect Ratio)

Slash-command entry bundle: `/music-vid-lyrics` (`skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md`).

Load these skills before generating a Goal 2 project under `src/projects/<slug>/` (keep starter `src/goal-2-music-video/` and `src/Root.tsx` clean unless explicitly updating the starter):

1. `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md` (slash-command bundle)
2. `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` (+ `references/beat-sync-checklist.md`)
3. `skill/shared-remotion/motion-design/SKILL.md` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy — translated strictly to Remotion; never Creator MCP)
4. `skill/shared-remotion/remotion-style-system/SKILL.md` (`src/shared/styles/` `VideoStylePreset` + `<SurfaceOverlay>`, `src/shared/safe-area.ts`, Style-Frame-First gate; plus `remotion-voiceover` **only** if a spoken intro/outro tag is requested — TTS is speech-only, never singing vocals)
5. Core Remotion skills in `skill/shared-remotion/` (`remotion-multimedia`, `remotion-markup`, `remotion-create`, `remotion-studio`, `remotion-render`, `remotion-best-practices`)

Built-in starter preset: `Goal2CodingLyrics` (`1080x1920`, `60fps`, dynamic length via `getTotalFramesForFps(audioAnalysis, 60)` from `src/goal-2-music-video/data/audio-analysis.json`). `/music-vid-lyrics` defaults to `60 fps` (matching TikTok/Reels/Shorts playback) and supports `30 | 60 | 120 fps` (`--fps 60` default in `scripts/analyze-audio.py`; note `120 fps` takes ~4x render time vs `30 fps` and social platforms transcode uploads to `60 fps`). Build any requested visual theme in `src/projects/<slug>/` on top of `scripts/analyze-audio.py`, time-based `getFrameAudioState()`, `getSpectrumBars()`, `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur` for continuous 2.5D/3D camera pans/whip-pans & optical polish, and flexible `font:` typography (`@remotion/google-fonts/*` or `public/fonts/<slug>/` via `src/shared/typography.ts`) — or optionally wrap `CodingLyricsReels`.

## 3. Mandatory Engineering Rules

- **Manual attached source paths only (no default path):** Inspect **only** the source path(s) explicitly attached by the user (for example under `references/<project>/...`). Never assume a default source path or scan `references/`/`public/` to guess assets (anti-hallucination); if missing or unreadable, halt and ask. Keep attached source paths read-only and stage only Remotion runtime assets (`public/ui/<slug>/` or trimmed `public/audio/<slug>/segment.mp3`).
- **Git-isolated generated projects:** Generate per-project Remotion compositions under gitignored `src/projects/<slug>/compositions.tsx` (exporting `ProjectCompositions: React.FC`, auto-discovered by `src/Root.tsx`) and helper scripts under gitignored `scripts/local/` so `git status` stays clean.
- **Remotion-only precedence & deterministic motion:** Deliver Goal 1 and Goal 2 strictly as Remotion React `.tsx` under `src/projects/<slug>/` (companion skills never authorize `index.html`, GSAP, or LottieFiles Creator MCP exports). Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output. Drive every animation from `useCurrentFrame()`, `interpolate()`, and `spring()` (or `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`). Never use CSS `transition`, CSS `@keyframes`, `Math.random()`, or `Date.now()` inside Remotion components.
- **Flexible typography (`font:`):** Honor any `font:` specified in the prompt (`Display`, `Lyric`/`Body`, `Mono`, `AccentItalic`) via `@remotion/google-fonts/<PascalCase>` or local `.ttf`/`.otf`/`.woff2` files staged into gitignored `public/fonts/<slug>/` and loaded via `@remotion/fonts` (`src/shared/typography.ts`).
- **No lazy screenshot zoom:** For Goal 1, rebuild simplified animatable React/HTML/CSS/SVG UI components. Raw screenshots staged in `public/ui/` belong only inside a framed device reveal or muted `<Video>`.
- **Locked BPM & sub-phrase sync:** For Goal 2, run `scripts/analyze-audio.py` to produce a locked 20–180 Hz bass-attack BPM grid rather than trusting raw rubato beat trackers, and split lyrics with mid-line pauses using `subPhrases`.
- **Safe areas (`src/shared/safe-area.ts`):** Use `SAFE_AREA_9_16` (`x: 80..1000`, `y: 240..1560`), `SAFE_AREA_16_9` (`x: 120..1800`, `y: 100..980`), `SAFE_AREA_1_1` (`x: 80..1000`, `y: 120..960`), and `getSafeAreaForDimensions(width, height)` so focal UI, captions (`CaptionsOverlay`), and lyrics stay clear of platform chrome.
- **TTS / Kokoro security & provider routing (`remotion-voiceover`):** NEVER use `kokorottsai.com` or `kokorotts.net` (scam lookalikes flagged on `hexgrad/Kokoro-82M`). Use `kokoro` (`kokoro-onnx`, CPU/CUDA only — never DirectML `dml`) for offline English, and `edge` (`edge-tts`) or `elevenlabs` for Indonesian (`id-ID`).
- **Windows CLI safety:** Pass Remotion props via `--props=./props.json` (never inline JSON quotes) and export MP4 with `--codec=h264 --pixel-format=yuv420p`.
- **Output location & repo hygiene:** Render all verification stills and final MP4s to `outputs/` (auto-create `outputs/` if missing). Never commit personal audio binaries (`public/audio/*.mp3`, `.wav`, `.m4a`, `.ogg`), personal font binaries (`public/fonts/*/`, `*.ttf`, `*.otf`, `*.woff`, `*.woff2`), `references/`, `outputs/`, `src/projects/*/`, `public/ui/*/`, `public/audio/*/`, `scripts/local/*` (except `README.md`), local machine paths, or copyrighted lyrics into tracked files.

## 4. Verification Loop (Required Before Finishing)

```bash
npm run lint
npm run compositions
npx remotion still <CompositionId> outputs/still-120.png --frame=120
npx remotion render <CompositionId> outputs/output.mp4 --codec=h264 --pixel-format=yuv420p
```

1. Inspect a Style-Frame-First PNG (`outputs/style-frame.png`) before building all scenes, then inspect rendered beat stills visually before running a full MP4 render.
2. For audio compositions (and VO-muxed Goal 1 reels), confirm both video (`h264`, `yuv420p`) and non-silent audio (`aac`, `48000 Hz`, `stereo`) via `ffprobe` and `ffmpeg -i outputs\<file>.mp4 -af volumedetect -f null NUL`.
