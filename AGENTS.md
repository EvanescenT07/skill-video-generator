# AGENTS.md

Repository instructions for AI coding agents working in `skill-video-gen`.

## Bootstrap

1. Read `AGENT_START.md`.
2. Ensure dependencies and synced skills exist:
   ```bash
   npm install && npm run skills:sync
   ```
   Synced skills live in `.agents/skills/` and `.claude/skills/` (sourced from `skill/`: `25` total = `15` shared + `8` Goal 1 + `2` Goal 2; `--goal 1` syncs `23`; `--goal 2` syncs `17`).
   After `npm run skills:sync`, type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly in Claude Code, Antigravity, Codex, or Cursor.

## Skill Routing

- **App UI motion graphic (Goal 1 — `/app-motion-graph`):** Load `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md` + `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` + `skill/goal-1-app-ui-motion/bang-motion/SKILL.md` + `skill/shared-remotion/motion-design/SKILL.md` + `skill/shared-remotion/*`. Deliverables are **strictly Remotion React `.tsx` under `src/projects/<slug>/`** (companion skills such as `motion-design`, `bang-motion`, `diagram-animation`, `isometric-animation`, `explainer-video`, `wrapped-video`, and `whiteboard-animation` supply choreography and anti-PPT principles ONLY — never `index.html`, GSAP, or CSS `@keyframes`, and NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output). Supports optional `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur` and custom `font:` roles via `@remotion/google-fonts/*` or `public/fonts/<slug>/` (`src/shared/typography.ts`).
- **Beat-synced music video (Goal 2 — `/music-vid-lyrics`):** Load `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md` + `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` + `skill/shared-remotion/motion-design/SKILL.md` + `skill/shared-remotion/*`. Run `python scripts/analyze-audio.py` (`--fps 60` default; supports `30 | 60 | 120`, noting `120fps` takes ~4x render time vs `30fps` and social platforms transcode to `60fps`) to generate gitignored `public/audio/<slug>/segment.mp3` and `src/projects/<slug>/audio-analysis.json`. Use `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur` for smooth continuous 2.5D/3D camera pans/whip-pans & optical polish, and `src/shared/typography.ts` / `@remotion/google-fonts/*` for custom `font:` specs. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.

## Compositions & Commands

- Compositions: `Goal1AppUiReels` (`1080x1920`, `30fps`), `Goal1AppUiWide` (`1920x1080`, `30fps`), `Goal2CodingLyrics` (`1080x1920`, `60fps` via `getTotalFramesForFps(audioAnalysis, 60)`).
- Preview: `npm run dev`
- Validate: `npm run lint` (`eslint src && tsc`), `npm run compositions`, `node scripts/sync-skills.mjs --check`
- Render: `npm run render:goal1`, `npm run render:goal1:wide`, `npm run render:goal2`

## Guardrails

- Require user-attached source path(s) in the prompt (never set a default source path or guess files to prevent hallucination); keep `references/` read-only, place generated projects in gitignored `src/projects/<slug>/compositions.tsx` + helper scripts in `scripts/local/` (never dirty tracked `src/Root.tsx`), and render stills/MP4s into `outputs/` (auto-created if absent).
- Goal 1 & Goal 2 deliverables must be strictly deterministic Remotion React `.tsx` (`useCurrentFrame()`, `interpolate()`, `spring()`, optional `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`); never output standalone `index.html`, GSAP, or CSS transitions/`@keyframes`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.
- Support user-requested `font:` specs via `@remotion/google-fonts/*` or local `.ttf`/`.otf`/`.woff2` staged into gitignored `public/fonts/<slug>/` (`src/shared/typography.ts` + `@remotion/fonts`).
- Always verify key frames with `npx remotion still` before exporting full MP4s.
- Use `--props=./props.json` and `--codec=h264 --pixel-format=yuv420p` for cross-platform MP4 exports.
- Never hardcode local user paths or commit personal audio or font binaries (`public/audio/*`, `public/fonts/*`).
