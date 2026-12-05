# Agent Bootstrap Guide (`AGENT_START.md`)

Read this file first when opening `skill-video-gen` as an AI coding agent.

## 1. Environment Setup (Run First)

```bash
npm install
npm run skills:sync
node scripts/sync-skills.mjs --check
```

- `npm run skills:sync` populates `.agents/skills/` and `.claude/skills/` from `skill/` (`24` skills across 3 groups: `14` shared + `8` Goal 1 + `2` Goal 2).
- Narrow sync options: `npm run skills:sync:goal1` (`22` skills) or `npm run skills:sync:goal2` (`16` skills).
- After `npm run skills:sync`, type `/app-motion-graph ...` or `/music-vid-lyrics ...` directly in **Claude Code**, **Antigravity**, **Codex**, or **Cursor**.
- For Goal 2 audio analysis (`scripts/analyze-audio.py`), verify `ffmpeg -version`, `ffprobe -version`, and install Python DSP packages:
  ```bash
  pip install -r scripts/requirements-audio.txt
  ```

## 2. Choose Goal & Load Required Skills

### Goal 1 — App UI Motion Graphic (9:16 Reels or 16:9 Wide)

Slash-command entry bundle: `/app-motion-graph` (`skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md`).

Load these skills before generating a Goal 1 project under `src/projects/<slug>/` (keep starter `src/goal-1-app-ui/` and `src/Root.tsx` clean unless explicitly updating the starter):

1. `skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md` (slash-command bundle)
2. `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` (+ `references/ui-choreography-checklist.md`)
3. `skill/goal-1-app-ui-motion/bang-motion/SKILL.md` (anti-PPT choreography rules)
4. Relevant style skill from `skill/goal-1-app-ui-motion/` (`explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`)
5. Core Remotion skills in `skill/shared-remotion/` (`remotion-create`, `remotion-markup`, `remotion-elements`, `remotion-interactivity`, `remotion-studio`, `remotion-render`, `remotion-best-practices`)

Target compositions: `Goal1AppUiReels` (`1080x1920`, `30fps`) and `Goal1AppUiWide` (`1920x1080`, `30fps`).

### Goal 2 — Beat-Synced Music Video (9:16 Default or Custom Aspect Ratio)

Slash-command entry bundle: `/music-vid-lyrics` (`skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md`).

Load these skills before generating a Goal 2 project under `src/projects/<slug>/` (keep starter `src/goal-2-music-video/` and `src/Root.tsx` clean unless explicitly updating the starter):

1. `skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md` (slash-command bundle)
2. `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md` (+ `references/beat-sync-checklist.md`)
3. Core Remotion skills in `skill/shared-remotion/` (`remotion-multimedia`, `remotion-markup`, `remotion-create`, `remotion-studio`, `remotion-render`, `remotion-best-practices`)

Built-in starter preset: `Goal2CodingLyrics` (`1080x1920`, `30fps`, dynamic length from `src/goal-2-music-video/data/audio-analysis.json`). `/music-vid-lyrics` is theme-agnostic: build any requested visual theme in `src/projects/<slug>/` on top of `scripts/analyze-audio.py`, `getFrameAudioState()`, and `getSpectrumBars()` (or optionally wrap `CodingLyricsReels`).

## 3. Mandatory Engineering Rules

- **Manual attached source paths only (no default path):** Inspect **only** the source path(s) explicitly attached by the user (for example under `references/<project>/...`). Never assume a default source path or scan `references/`/`public/` to guess assets (anti-hallucination); if missing or unreadable, halt and ask. Keep attached source paths read-only and stage only Remotion runtime assets (`public/ui/<slug>/` or trimmed `public/audio/<slug>/segment.mp3`).
- **Git-isolated generated projects:** Generate per-project Remotion compositions under gitignored `src/projects/<slug>/compositions.tsx` (exporting `ProjectCompositions: React.FC`, auto-discovered by `src/Root.tsx`) and helper scripts under gitignored `scripts/local/` so `git status` stays clean.
- **Deterministic motion only:** Drive every animation from `useCurrentFrame()`, `interpolate()`, and `spring()`. Never use CSS `transition`, CSS `@keyframes`, `Math.random()`, or `Date.now()` inside Remotion components.
- **No lazy screenshot zoom:** For Goal 1, rebuild simplified animatable React/HTML/CSS/SVG UI components. Raw screenshots staged in `public/ui/` belong only inside a framed device reveal or muted `<Video>`.
- **Locked BPM & sub-phrase sync:** For Goal 2, run `scripts/analyze-audio.py` to produce a locked 20–180 Hz bass-attack BPM grid rather than trusting raw rubato beat trackers, and split lyrics with mid-line pauses using `subPhrases`.
- **Safe areas:** Keep critical text and interactive UI inside `x: 80..1000`, `y: 240..1560` on `1080x1920` vertical canvases.
- **Windows CLI safety:** Pass Remotion props via `--props=./props.json` (never inline JSON quotes) and export MP4 with `--codec=h264 --pixel-format=yuv420p`.
- **Output location & repo hygiene:** Render all verification stills and final MP4s to `outputs/` (auto-create `outputs/` if missing). Never commit personal audio binaries (`public/audio/*.mp3`, `.wav`, `.m4a`, `.ogg`), `references/`, `outputs/`, `src/projects/*/`, `public/ui/*/`, `public/audio/*/`, `scripts/local/*` (except `README.md`), local machine paths, or copyrighted lyrics into tracked files.

## 4. Verification Loop (Required Before Finishing)

```bash
npm run lint
npm run compositions
npx remotion still <CompositionId> outputs/still-120.png --frame=120
npx remotion render <CompositionId> outputs/output.mp4 --codec=h264 --pixel-format=yuv420p
```

1. Inspect rendered verification stills visually before running a full MP4 render.
2. For audio compositions, confirm both video (`h264`, `yuv420p`) and non-silent audio (`aac`, `48000 Hz`, `stereo`) via `ffprobe` and `ffmpeg -af volumedetect`.
