# CLAUDE.md

Instructions for Claude Code working in `skill-video-gen`.

## First-Run Setup

Run once after cloning to install Remotion dependencies and mirror skills into `.claude/skills/` (and `.agents/skills/`):

```bash
npm install && npm run skills:sync
```

`npm run skills:sync` mirrors `25` skills (`15` shared + `8` Goal 1 + `2` Goal 2; `--goal 1` syncs `23`, `--goal 2` syncs `17`). Once synced, you can type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly as slash commands in **Claude Code**, **Antigravity**, **Codex**, or **Cursor**.

See `AGENT_START.md` for the full agent checklist.

## Skills to Load

- **Goal 1 — App UI Motion Graphic (`/app-motion-graph`):** `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md`, `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` (+ `references/ui-choreography-checklist.md`), `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`, `skill/shared-remotion/motion-design/SKILL.md`, plus core Remotion skills under `skill/shared-remotion/`. **Remotion-Only Precedence:** Goal 1 outputs are strictly deterministic Remotion React `.tsx` under `src/projects/<slug>/` — companion skills (`motion-design`, `bang-motion`, `diagram-animation`, `isometric-animation`, `explainer-video`, `wrapped-video`, `whiteboard-animation`) provide choreography and anti-PPT principles only, never `index.html`, GSAP, or LottieFiles Creator MCP exports.
- **Goal 2 — Beat-Synced Music Video (`/music-vid-lyrics`):** `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md`, `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` (+ `references/beat-sync-checklist.md`), `skill/shared-remotion/motion-design/SKILL.md`, and core Remotion skills under `skill/shared-remotion/`. Defaults to `60 fps` (`30 | 60 | 120 fps` supported via `--fps` and time-based audio/lyric helpers; note `120 fps` takes ~4x render time vs `30 fps` and social platforms transcode to `60 fps`).

## Key Paths & Commands

- `src/Root.tsx` — Starter composition registry (`Goal1AppUiReels` `30fps`, `Goal1AppUiWide` `30fps`, `Goal2CodingLyrics` `60fps` via `getTotalFramesForFps(audioAnalysis, 60)`) plus auto-discovery for gitignored `src/projects/*/compositions.tsx`.
- `src/shared/` — Shared `CameraRig3D.tsx` (continuous 2.5D/3D camera pans, spring tracking, whip-pans & `@remotion/motion-blur` wrapper) and `typography.ts` (typed `Display`/`Lyric`/`Mono`/`AccentItalic` contract & `@remotion/fonts` loader for gitignored `public/fonts/<slug>/`, alongside `@remotion/google-fonts/*`).
- `src/projects/` — Gitignored per-project generated code (`<slug>/compositions.tsx`), leaving tracked starters clean.
- `public/fonts/` — Gitignored runtime local font files (`public/fonts/<slug>/*.ttf|.otf|.woff2`); only `README.md` is tracked.
- `scripts/local/` — Gitignored per-project helper scripts.
- `src/goal-1-app-ui/` — Starter App UI motion graphic composition & Zod schema.
- `src/goal-2-music-video/` — Starter beat-synced music video composition, 3D editor stage, audio-math helpers, and sample `data/audio-analysis.json`.
- `scripts/analyze-audio.py` — Sample-accurate FFmpeg trimmer + locked 20–180 Hz BPM grid & phrase extractor (`pip install -r scripts/requirements-audio.txt`).
- `npm run lint` — Must exit 0 (`eslint src && tsc`) before rendering.
- `npx remotion still <CompositionId> outputs/still.png --frame=<N>` — Inspect stills visually before final MP4 export.
- `npx remotion render <CompositionId> outputs/<name>.mp4 --codec=h264 --pixel-format=yuv420p` — Final H.264 render (pass props via `--props=./props.json` on Windows).

## Hard Constraints

- Require user-attached source path(s) with zero default source path (halt & ask if missing/unreadable to prevent hallucination); keep `references/` read-only, put generated projects in gitignored `src/projects/<slug>/` + `scripts/local/` (never dirty `src/Root.tsx`), and render stills/MP4s into `outputs/` (auto-created if absent).
- Remotion-only precedence & deterministic frame-driven animations only (`useCurrentFrame()`, `interpolate()`, `spring()`, optional `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`); never generate standalone `index.html`, GSAP, CSS transitions, or `@keyframes`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.
- Support user `font:` prompts via `@remotion/google-fonts/*` or local font files staged into gitignored `public/fonts/<slug>/` (`src/shared/typography.ts`).
- Keep 9:16 (`1080x1920`) focal UI and lyrics inside safe margins (`x: 80..1000`, `y: 240..1560`).
- Never commit personal `.mp3`/`.wav` assets, personal font binaries (`public/fonts/*`), copyrighted lyrics, or local absolute paths.
