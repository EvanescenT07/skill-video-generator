# AGENTS.md

Repository instructions for AI coding agents working in `skill-video-gen`.

## Bootstrap

1. Read `AGENT_START.md`.
2. Ensure dependencies and synced skills exist:
   ```bash
   npm install && npm run skills:sync
   ```
   Synced skills live in `.agents/skills/` and `.claude/skills/` (sourced from `skill/`: `24` total = `14` shared + `8` Goal 1 + `2` Goal 2; `--goal 1` syncs `22`; `--goal 2` syncs `16`).
   After `npm run skills:sync`, type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly in Claude Code, Antigravity, Codex, or Cursor.

## Skill Routing

- **App UI motion graphic (Goal 1 — `/app-motion-graph`):** Load `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md` + `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` + `skill/goal-1-app-ui-motion/bang-motion/SKILL.md` + `skill/shared-remotion/*`.
- **Beat-synced music video (Goal 2 — `/music-vid-lyrics`):** Load `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md` + `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` + `skill/shared-remotion/*`. Run `python scripts/analyze-audio.py` to generate gitignored `public/audio/<slug>/segment.mp3` and `src/projects/<slug>/audio-analysis.json`.

## Compositions & Commands

- Compositions: `Goal1AppUiReels` (`1080x1920`), `Goal1AppUiWide` (`1920x1080`), `Goal2CodingLyrics` (`1080x1920`).
- Preview: `npm run dev`
- Validate: `npm run lint` (`eslint src && tsc`), `npm run compositions`, `node scripts/sync-skills.mjs --check`
- Render: `npm run render:goal1`, `npm run render:goal1:wide`, `npm run render:goal2`

## Guardrails

- Require user-attached source path(s) in the prompt (never set a default source path or guess files to prevent hallucination); keep `references/` read-only, place generated projects in gitignored `src/projects/<slug>/compositions.tsx` + helper scripts in `scripts/local/` (never dirty tracked `src/Root.tsx`), and render stills/MP4s into `outputs/` (auto-created if absent).
- All Remotion motion must be deterministic (`useCurrentFrame()`, `interpolate()`, `spring()`); zero CSS transitions or `@keyframes`.
- Always verify key frames with `npx remotion still` before exporting full MP4s.
- Use `--props=./props.json` and `--codec=h264 --pixel-format=yuv420p` for cross-platform MP4 exports.
- Never hardcode local user paths or commit personal audio binaries.
