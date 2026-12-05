# CLAUDE.md

Instructions for Claude Code working in `skill-video-gen`.

## First-Run Setup

Run once after cloning to install Remotion dependencies and mirror skills into `.claude/skills/` (and `.agents/skills/`):

```bash
npm install && npm run skills:sync
```

`npm run skills:sync` mirrors `24` skills (`14` shared + `8` Goal 1 + `2` Goal 2; `--goal 1` syncs `22`, `--goal 2` syncs `16`). Once synced, you can type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly as slash commands in **Claude Code**, **Antigravity**, **Codex**, or **Cursor**.

See `AGENT_START.md` for the full agent checklist.

## Skills to Load

- **Goal 1 — App UI Motion Graphic (`/app-motion-graph`):** `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md`, `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` (+ `references/ui-choreography-checklist.md`), `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`, plus core Remotion skills under `skill/shared-remotion/`.
- **Goal 2 — Beat-Synced Music Video (`/music-vid-lyrics`):** `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md`, `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` (+ `references/beat-sync-checklist.md`), and core Remotion skills under `skill/shared-remotion/`.

## Key Paths & Commands

- `src/Root.tsx` — Starter composition registry (`Goal1AppUiReels`, `Goal1AppUiWide`, `Goal2CodingLyrics`) plus auto-discovery for gitignored `src/projects/*/compositions.tsx`.
- `src/projects/` — Gitignored per-project generated code (`<slug>/compositions.tsx`), leaving tracked starters clean.
- `scripts/local/` — Gitignored per-project helper scripts.
- `src/goal-1-app-ui/` — Starter App UI motion graphic composition & Zod schema.
- `src/goal-2-music-video/` — Starter beat-synced music video composition, 3D editor stage, audio-math helpers, and sample `data/audio-analysis.json`.
- `scripts/analyze-audio.py` — Sample-accurate FFmpeg trimmer + locked 20–180 Hz BPM grid & phrase extractor (`pip install -r scripts/requirements-audio.txt`).
- `npm run lint` — Must exit 0 (`eslint src && tsc`) before rendering.
- `npx remotion still <CompositionId> outputs/still.png --frame=<N>` — Inspect stills visually before final MP4 export.
- `npx remotion render <CompositionId> outputs/<name>.mp4 --codec=h264 --pixel-format=yuv420p` — Final H.264 render (pass props via `--props=./props.json` on Windows).

## Hard Constraints

- Require user-attached source path(s) with zero default source path (halt & ask if missing/unreadable to prevent hallucination); keep `references/` read-only, put generated projects in gitignored `src/projects/<slug>/` + `scripts/local/` (never dirty `src/Root.tsx`), and render stills/MP4s into `outputs/` (auto-created if absent).
- Deterministic frame-driven animations only (`useCurrentFrame()`, `interpolate()`, `spring()`); no CSS transitions or keyframes.
- Keep 9:16 (`1080x1920`) focal UI and lyrics inside safe margins (`x: 80..1000`, `y: 240..1560`).
- Never commit personal `.mp3`/`.wav` assets, copyrighted lyrics, or local absolute paths.
