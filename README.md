# skill-video-gen

Portable Remotion + AI Agent skill starter for generating production H.264 MP4 videos from prompts, UI references, and audio tracks.

Two end-to-end workflows ship ready out of the box:

- **Goal 1 — App UI Motion Graphics (`Goal1AppUiReels` 9:16 & `Goal1AppUiWide` 16:9):** Strictly deterministic Remotion React `.tsx` interfaces, metric count-ups, cursor click choreography, continuous 2.5D/3D camera pans (`src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`), and custom `font:` typography driven by `useCurrentFrame()`.
- **Goal 2 — Beat-Synced Music Videos (`/music-vid-lyrics` 9:16 `60fps` default, supporting `30 | 60 | 120 fps` and 16:9 / 1:1):** Sample-accurate audio trimming, locked 20–180 Hz bass-attack BPM grid fitting, per-frame multi-band energy (`rms`, `bass`, `subBass`, `vocal`), smooth 2.5D/3D virtual camera choreography (`CameraRig3D` + `@remotion/motion-blur`), custom `font:` typography, and beat-locked lyric/visual stages supporting **any custom theme** (kinetic typography, editorial, cinematic ballad, vinyl/cover-art, retro VHS, 3D visualizer, or the optional `Goal2CodingLyrics` starter preset).

## Requirements

| Tool | Version | Needed For |
| --- | --- | --- |
| Node.js & npm | `>=20.19` (`^20.19.0 \|\| ^22.13.0 \|\| >=24`) | Remotion Studio, skill sync, linting, MP4 rendering |
| Python + pip | `>=3.10` + `scripts/requirements-audio.txt` (plus optional `scripts/requirements-vo.txt`) | Goal 2 audio analysis (`scripts/analyze-audio.py`) & optional TTS/VO mix (`scripts/generate-vo.py`, `scripts/mix-audio.py`) |
| FFmpeg + `ffprobe` | Any modern build on `PATH` | Goal 2 audio trimming, VO/BGM mixing & post-render MP4 stream checks |

## Quick Start

### Windows (CMD)

```cmd
scripts\setup.cmd
```

Include `--with-python` for Goal 2 audio analysis, and optional `--with-vo` for TTS voiceover & audio mixing (`scripts/requirements-vo.txt`):

```cmd
scripts\setup.cmd --with-python --with-vo
```

### macOS / Linux (Bash)

```bash
chmod +x scripts/setup.sh
./scripts/setup.sh --with-python --with-vo
```

### Manual Setup (Any OS)

```bash
npm install
npm run skills:sync
node scripts/sync-skills.mjs --check
```

For Goal 2 Python DSP dependencies (and optional Voiceover TTS + mixing dependencies):

```bash
pip install -r scripts/requirements-audio.txt
pip install -r scripts/requirements-vo.txt
```

Sync only one goal's skills if you want a smaller `.agents/skills/` and `.claude/skills/` footprint:

```bash
npm run skills:sync:goal1
npm run skills:sync:goal2
```

## Source Materials (`references/`) & Output Directory (`outputs/`)

### Source Materials (`references/`, gitignored)

- Place raw project source materials locally under `references/<project>/<detail>/` (for example: UI screenshots, screen recordings, logos, markdown/text briefs, JSON specs, audio tracks, lyrics files, or visual moodboards).
- **No default source path (anti-hallucination):** Skills intentionally define **no default source path** and never scan `references/` or `public/` blindly to guess files. Always attach the exact file or detail subfolder path manually in your prompt; if omitted or invalid, the agent halts and asks before generating.
- **Read-only source -> Remotion runtime staging + isolated local project code:** Because Remotion's `staticFile()` only serves assets inside `public/`, the agent treats your attached `references/` path as read-only and places all generated code, staged runtime assets, and helper scripts into gitignored local folders so tracked repo files stay 100% clean:
  - **Goal 1 (`/app-motion-graph`):** Outputs strictly Remotion React `.tsx` components and `compositions.tsx` inside `src/projects/<slug>/` (auto-discovered by `src/Root.tsx`), copies only needed runtime visual media into `public/ui/<slug>/`, stages any custom local fonts into `public/fonts/<slug>/`, and puts any helper scripts in `scripts/local/`. Companion motion skills (`bang-motion`, `diagram-animation`, `isometric-animation`, etc.) provide choreography and anti-PPT principles only — never standalone `index.html` or GSAP.
  - **Goal 2 (`/music-vid-lyrics`):** Passes your attached audio path straight to `scripts/analyze-audio.py --input <attached-audio-path>` (default `--fps 60`, or `30` / `120`), writing trimmed audio to `public/audio/<slug>/segment.mp3`, optional custom fonts to `public/fonts/<slug>/`, and analysis + `compositions.tsx` to `src/projects/<slug>/`.

### Rendered Outputs (`outputs/`, gitignored)

- All verification PNG stills and final H.264 MP4 renders write to `outputs/`.
- **Manual or automatic folder creation:** You can create `outputs/` manually anytime (`mkdir outputs`), **or** leave it absent — the slash-command skills (`if not exist outputs mkdir outputs` / `mkdir -p outputs`) and `npx remotion still` / `npx remotion render` automatically create `outputs/` when generating stills and videos.

## Slash Commands & Copy-Paste AI Agent Prompts

After running `npm run skills:sync`, you can invoke the two goal bundles directly as slash commands in **Claude Code**, **Antigravity**, **Codex**, or **Cursor**, attaching your exact source path(s) manually in the prompt:

- **`/app-motion-graph`** (`skill/goal-1-app-ui-motion/app-motion-graph/SKILL.md`):
  ```text
  /app-motion-graph 9:16 60fps <ATTACH_SOURCE_PATH> font: Space Grotesk + Inter Create a 10s product launch motion reel using the screenshots, branding, and brief at the attached path, with metric count-ups, smooth 3D camera pans, and cursor zoom-to-click
  ```
  *(Example attached paths: `@references/<project>/` or a detail path like `references/<project>/<feature>/` + `references/<project>/brief.md`. Goal 1 deliverables are strictly Remotion React `.tsx` under `src/projects/<slug>/` — companion skills such as `bang-motion`, `diagram-animation`, `isometric-animation`, `explainer-video`, `wrapped-video`, and `whiteboard-animation` supply choreography and anti-PPT principles only, never `index.html` or GSAP. No default path is assumed; if none is attached, the agent asks before proceeding.)*
- **`/music-vid-lyrics`** (`skill/goal-2-music-beat-video/music-vid-lyrics/SKILL.md`):
  ```text
  /music-vid-lyrics <ATTACH_SOURCE_PATH> 01:15-01:45 60fps font: Syne + Plus Jakarta Sans + JetBrains Mono Use the audio track and lyrics/notes from the attached path; <YOUR_VISUAL_THEME_OR_MOOD>, continuous 3D camera pans, lock BPM to bass attacks and boost visual impact on chorus peak
  ```
  *(Attach an audio file path or a detail folder such as `references/<project>/` containing the audio track plus optional lyrics/artwork/mood notes. Defaults to `60fps` for silky TikTok/Reels/Shorts playback; `30fps` and `120fps` are also supported — note `120fps` takes ~4x longer to render than `30fps` and most social platforms transcode uploads back down to `60fps`. Any visual style and `font: Display + Lyric + Mono` combination works via `@remotion/google-fonts/*` or local font files staged into `public/fonts/<slug>/`.)*

Or paste one of these standalone prompts directly into **Claude Code**, **Cursor**, **Codex**, **Gemini CLI**, or **Antigravity** after cloning this repo.

### 1. First-Time Bootstrap Prompt

```text
Read AGENT_START.md, then run `npm install`, `npm run skills:sync`, `node scripts/sync-skills.mjs --check`, `npm run lint`, and `npm run compositions`. Confirm all 27 skills (17 shared, 8 Goal 1, 2 Goal 2) and 3 compositions (Goal1AppUiReels, Goal1AppUiWide, Goal2CodingLyrics) are ready.
```

### 2. Goal 1 Prompt — App UI Motion Graphic (Attached Source Path -> MP4)

```text
Load `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md`, `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`, `skill/shared-remotion/motion-design/SKILL.md`, and `skill/shared-remotion/remotion-create/SKILL.md`.
Inspect ONLY my attached source path `<ATTACH_SOURCE_PATH>` (do not guess or scan unattached paths; ask me if missing or ambiguous) and build a 10-second 9:16 (1080x1920, 60fps) App UI motion video strictly as Remotion React `.tsx` in gitignored `src/projects/<slug>/` (exporting `ProjectCompositions` in `compositions.tsx`; never generate standalone `index.html`/GSAP and do not modify tracked `src/Root.tsx` or starter `src/goal-1-app-ui/`):
- App name: "<YOUR_APP_NAME>"
- Headline: "<YOUR_TAGLINE>"
- Font: <Display> + <Body> + <Mono> (via `@remotion/google-fonts/*` or local fonts staged into `public/fonts/<slug>/` with `src/shared/typography.ts`)
- Key beats: 1) dashboard reveal with metric count-ups, 2) pointer cursor glides to "<CTA_BUTTON>" with click ripple + smooth 2.5D/3D camera pan/zoom (`src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`), 3) confirmation state + closing CTA.
- Keep my attached source path read-only; copy only needed runtime media into `public/ui/<slug>/` and rebuild simplified animatable React/CSS/SVG UI elements (do not just zoom a static screenshot).
Run `npm run lint`, render verification stills at frames 60, 240, and 440 into `outputs/` with `npx remotion still`, inspect them, then export `outputs/app-ui-reels.mp4` with `--codec=h264 --pixel-format=yuv420p`.
```

### 3. Goal 2 Prompt — Beat-Synced Music Video (Attached Source Path + Timestamps -> MP4)

```text
Load `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md`, `skill/goal-2-music-beat-video/music-beat-video-generator/references/beat-sync-checklist.md`, and `skill/shared-remotion/motion-design/SKILL.md`.
Inspect ONLY my attached source path(s) (`<ATTACH_SOURCE_AUDIO_PATH>` and optional `<ATTACH_LYRICS_JSON>` / mood assets; do not assume any default path—ask me if missing):
1. Run `python scripts/analyze-audio.py --input <ATTACH_SOURCE_AUDIO_PATH> --start 01:15 --end 01:45 --fps 60 --out-audio public/audio/<slug>/segment.mp3 --out-json src/projects/<slug>/audio-analysis.json [--lyrics <ATTACH_LYRICS_JSON>]` (`--fps 60` default; supports `30 | 60 | 120`).
2. Build gitignored `src/projects/<slug>/compositions.tsx` (exporting `ProjectCompositions` with a custom visual stage matching `<YOUR_VISUAL_THEME_OR_MOOD>`, custom `font: <Display> + <Lyric> + <Mono>` via `@remotion/google-fonts/*` or `public/fonts/<slug>/` + `src/shared/typography.ts`, smooth 2.5D/3D camera pans via `src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`, and beat/energy sync via `getFrameAudioState()`/`getSpectrumBars()` + `getTotalFramesForFps()`; or optionally wrap `CodingLyricsReels`; keep tracked `src/Root.tsx` and starter `src/goal-2-music-video/data/*` clean).
3. Keep all visual elements inside the 9:16 TikTok/Reels safe zone (`x: 80..1000`, `y: 240..1560`).
4. Run `npm run lint`, render & visually inspect 4 key stills in `outputs/` via `npx remotion still <ProjectCompositionId>`, then render `outputs/music-video.mp4` (`--codec=h264 --pixel-format=yuv420p`) and verify video/audio streams with `ffprobe`.
```

## Repository Layout

```text
skill-video-gen/
├── README.md
├── AGENT_START.md                    # Universal agent bootstrap instructions
├── AGENTS.md                         # Auto-loaded instructions (Codex / Cursor / Antigravity)
├── CLAUDE.md                         # Auto-loaded instructions (Claude Code)
├── LICENSE
├── THIRD_PARTY_NOTICES.md
├── package.json
├── remotion.config.ts
├── tsconfig.json
├── eslint.config.mjs
├── scripts/
│   ├── sync-skills.mjs               # Syncs skill/ -> .agents/skills/ & .claude/skills/
│   ├── analyze-audio.py              # FFmpeg trim + locked BPM grid + energy/phrase JSON
│   ├── generate-vo.py                # Pluggable TTS (kokoro / edge / elevenlabs) -> VO MP3 + @remotion/captions + VoTimeline
│   ├── mix-audio.py                  # Procedural UI foley SFX + RMS ducked BGM + -14 LUFS master MP3
│   ├── validate-captions.mjs         # Schema, leading-space, CPS & safe-area QA for Caption[]
│   ├── tts_providers/                # Provider adapters (kokoro_provider, edge_provider, elevenlabs_provider)
│   ├── requirements-audio.txt        # Python DSP dependencies (Goal 2)
│   ├── requirements-vo.txt           # Optional Python VO/TTS dependencies (kokoro-onnx, edge-tts)
│   ├── setup.cmd                     # Windows CMD setup script (--with-python, --with-vo)
│   ├── setup.sh                      # macOS / Linux setup script (--with-python, --with-vo)
│   └── local/                        # Gitignored per-project helper scripts (only README.md tracked)
├── skill/
│   ├── shared-remotion/              # 17 shared skills (14 Remotion + motion-design + remotion-style-system + remotion-voiceover)
│   ├── goal-1-app-ui-motion/         # 8 skills: app-motion-graph (/app-motion-graph), app-ui-motion-generator + 6 motion/explainer skills
│   └── goal-2-music-beat-video/      # 2 skills: music-vid-lyrics (/music-vid-lyrics), music-beat-video-generator + beat-sync checklist
├── references/                       # Gitignored per-project source materials (attached manually in prompts; no default path)
├── outputs/                          # Gitignored rendered stills & MP4s (create manually or auto-created by skill/render)
├── public/
│   ├── ui/                           # Runtime staged Goal 1 media (public/ui/*/ gitignored)
│   ├── audio/                        # Runtime trimmed Goal 2 audio & VO mixes (public/audio/*/ & binaries gitignored)
│   └── fonts/                        # Runtime staged local .ttf/.otf/.woff2 fonts (public/fonts/*/ & binaries gitignored; README.md tracked)
└── src/
    ├── index.ts
    ├── env.d.ts                      # Ambient webpackContext types for local project discovery
    ├── Root.tsx                      # Registers starter compositions + auto-discovers src/projects/*/compositions.tsx
    ├── projects/                     # Gitignored per-project generated code (only README.md tracked)
    ├── shared/
    │   ├── CameraRig3D.tsx           # Continuous 2.5D/3D virtual camera rig, spring tracking, whip-pans & @remotion/motion-blur
    │   ├── typography.ts             # Typed Display/Lyric/Mono/AccentItalic font contract & @remotion/fonts loader
    │   ├── safe-area.ts              # Safe-area bounds (9:16, 16:9, 1:1) & getSafeAreaForDimensions()
    │   ├── vo-timeline.ts            # Zod VoTimeline schema & getVoTotalFrames() / getActiveVoBeat() helpers
    │   ├── CaptionsOverlay.tsx       # @remotion/captions (createTikTokStyleCaptions) safe-area subtitle overlay
    │   └── styles/                   # Clean-room MIT VideoStylePreset system (8 presets + mergeCustomStylePreset + SurfaceOverlay)
    ├── goal-1-app-ui/
    │   ├── schema.ts
    │   └── AppUiShowcase.tsx
    └── goal-2-music-video/
        ├── CodingLyricsReels.tsx
        ├── types/coding-lyrics.ts
        ├── utils/audio-math.ts
        ├── data/
        │   ├── audio-analysis.json   # Clean 10s sample dataset (works with zero audio files)
        │   └── lyric-code-script.ts
        └── components/
            ├── StudioBackdrop.tsx
            ├── EditorStage3D.tsx
            └── HudAndSpectrum.tsx
```

## Registered Compositions & npm Scripts

| Composition ID | Resolution | FPS | Default Duration | npm Render Command |
| --- | --- | --- | --- | --- |
| `Goal1AppUiReels` | `1080x1920` (9:16) | `30` | `240` frames (8s) | `npm run render:goal1` |
| `Goal1AppUiWide` | `1920x1080` (16:9) | `30` | `240` frames (8s) | `npm run render:goal1:wide` |
| `Goal2CodingLyrics` | `1080x1920` (9:16) | `60` | `getTotalFramesForFps(audioAnalysis, 60)` | `npm run render:goal2` |

Other scripts:

- `npm run dev` / `npm run studio` — Open interactive Remotion Studio (`http://localhost:3000`)
- `npm run compositions` — List registered compositions and dimensions
- `npm run lint` — Run `eslint src && tsc`
- `npm run skills:sync` — Sync all 27 skills (`17` shared + `8` Goal 1 + `2` Goal 2) to `.agents/skills/` and `.claude/skills/`
- `npm run skills:sync:goal1` — Sync shared Remotion + Goal 1 skills (25 skills)
- `npm run skills:sync:goal2` — Sync shared Remotion + Goal 2 skills (19 skills)

## Shared Camera Rig, Style System, Voiceover & Flexible Typography

- **Remotion-Only Precedence (Goal 1 & Goal 2):** Every generated composition is deterministic Remotion React `.tsx` inside `src/projects/<slug>/` driven by `useCurrentFrame()`, `spring()`, and `interpolate()`. Companion skills (`motion-design`, `bang-motion`, `diagram-animation`, `isometric-animation`, `explainer-video`, `wrapped-video`, `whiteboard-animation`) provide choreography, timing, easing, and anti-PPT design principles only — never standalone `index.html`, GSAP, or CSS `@keyframes`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.
- **Clean-Room Film-Style System (`src/shared/styles/` + `src/shared/safe-area.ts` + `remotion-style-system`):** Pick one of 8 curated clean-room MIT `VideoStylePreset`s (`dark-tech-keynote`, `swiss-editorial`, `clean-product-stage`, `data-story`, `kinetic-flash`, `neon-synth`, `retro-film-crt`, `minimal-ballad`) or fork a brand style with `mergeCustomStylePreset()` in gitignored `src/projects/_styles/<brand>.ts`. Layer `<SurfaceOverlay preset={stylePreset} />` for deterministic grain/vignette polish, keep layouts inside `getSafeAreaForDimensions(width, height)`, and pass the mandatory Style-Frame-First `npx remotion still` gate before building all scenes.
- **Pluggable Voiceover, Captions & Audio Mix (`remotion-voiceover` + `@remotion/captions`):**
  - Generate narration + `@remotion/captions` word timing + `VoTimeline` via `scripts/generate-vo.py`, validate readability with `scripts/validate-captions.mjs`, mix procedural UI foley + `-8 dB` RMS sidechain-ducked BGM (`-14 LUFS`) via `scripts/mix-audio.py`, and render subtitles with `<CaptionsOverlay>` (`src/shared/CaptionsOverlay.tsx`) + `src/shared/vo-timeline.ts`.
  - **Provider routing & Kokoro security warning:** Use `kokoro` (`kokoro-onnx`) for **100% local offline English** (`en-us`/`en-gb`, CPU/CUDA only — never DirectML `dml`; **NO Indonesian `id` support**), `edge` (`edge-tts`, `boundary="WordBoundary"`) for **free online Indonesian (`id-ID-ArdiNeural`)**, and `elevenlabs` (`ELEVENLABS_API_KEY`) for cloud SLA. **NEVER visit, download from, or send data to `kokorottsai.com` or `kokorotts.net`** (flagged scam lookalikes on official `hexgrad/Kokoro-82M`). Note: TTS providers are **speech-only** (not for Goal 2 singing vocals).
- **Smooth 3D Camera & Optical Polish (`src/shared/CameraRig3D.tsx` + `@remotion/motion-blur`):** Wrap 2.5D/3D stage layers in `CameraRig3D` for one continuous virtual stage featuring smooth cubic-bezier waypoint pans, critically-damped `spring()` tracking, multi-pane whip-pans without hard cuts, gentle beat-reactive recoil, and optional motion blur via `@remotion/motion-blur` (`HtmlInCanvasMotionBlur`), paired with subtle active-lyric/UI bloom and optical vignettes.
- **Flexible Typography (`font:` + `src/shared/typography.ts`):** Specify any `font: Display + Lyric + Mono` (or `Display + Body + Mono` / `AccentItalic`) in your prompt:
  - **Google Fonts:** Loaded deterministically via `@remotion/google-fonts/<PascalCase>`.
  - **Local Font Files (`.ttf`, `.otf`, `.woff`, `.woff2`):** Staged into gitignored `public/fonts/<slug>/` and loaded through `@remotion/fonts` using `src/shared/typography.ts` (`staticFile("fonts/<slug>/...")`). Never commit personal font binaries.

## Goal 1 Walkthrough — App UI Motion Graphic

1. Keep raw product screenshots, logos, screen recordings, and design briefs in a local source folder (for example `references/<project>/...`) and attach that path manually in your `/app-motion-graph` prompt, or stage runtime assets selectively into `public/ui/` (e.g., `public/ui/<slug>/dashboard.png`).
2. Launch `npm run dev` and open `Goal1AppUiReels` or `Goal1AppUiWide`.
3. Customize props via Remotion Studio sidebar, `src/Root.tsx`, or a JSON props file (`--props=./props.json`):
   ```json
   {
     "appName": "PulseOps",
     "tagline": "Deploy previews locked to every PR",
     "ctaText": "Ship Release",
     "accentColor": "#6366F1",
     "secondaryColor": "#06B6D4",
     "stats": [
       { "label": "Conversion Lift", "value": 42, "suffix": "%" },
       { "label": "Render Speed", "value": 60, "suffix": "fps" },
       { "label": "Active Teams", "value": 1280, "suffix": "+" }
     ],
     "referenceImageFile": "ui/dashboard.png"
   }
   ```
4. Verify key frames before full export (`outputs/` is created automatically if missing, or create it manually beforehand):
   ```bash
   npx remotion still Goal1AppUiReels outputs/still-120.png --frame=120
   ```
5. Render final MP4:
   ```bash
   npx remotion render Goal1AppUiReels outputs/goal1-app-ui-reels.mp4 --props=./props.json --codec=h264 --pixel-format=yuv420p
   ```

## Goal 2 Walkthrough — Beat-Synced Music Video

1. Store your source track (and optional lyrics/mood files) in your local attached source folder (for example `references/<project>/track.mp3` — `references/` and audio binaries are `.gitignore`d).
2. Optional: create a segment-relative `lyrics.json` (timestamps relative to `--start`, starting at `0.0`):
   ```json
   [
     {
       "startSec": 0.50,
       "endSec": 4.10,
       "text": "Ship the build while the city sleeps"
     },
     {
       "startSec": 4.90,
       "endSec": 8.60,
       "text": "Every frame locked right to the beat",
       "subPhrases": [
         { "startSec": 4.90, "endSec": 6.40, "text": "Every frame locked" },
         { "startSec": 7.10, "endSec": 8.60, "text": "right to the beat" }
       ]
     }
   ]
   ```
   Omit `--lyrics` to auto-segment harmonic vocal islands (`[Phrase 1]`, `[Phrase 2]`, ...) that you can edit afterward.
3. Run the audio pipeline directly against your attached audio path:
   ```bash
   python scripts/analyze-audio.py \
     --input <ATTACH_SOURCE_AUDIO_PATH> \
     --start 01:15 \
     --end 01:45 \
     --out-audio public/audio/segment.mp3 \
     --out-json src/goal-2-music-video/data/audio-analysis.json \
     --lyrics lyrics.json
   ```
   Useful flags:
   - `--bpm <float>` — override BPM manually while still phase-locking beats to 20–180 Hz bass attacks.
   - `--fps <int>` — primary analysis & target composition frame rate (`60` default for native TikTok/Reels/Shorts smoothness; supports `30`, `60`, or `120`). Note: `120 fps` multiplies render time (~4x vs `30 fps`, ~2x vs `60 fps`), and most social platforms transcode uploads back down to `60 fps`.
   - `--keep-wav` — retain the extracted 48 kHz stereo PCM WAV beside `--out-audio`.
4. `src/Root.tsx` reads `bpm` and derives `durationInFrames` at `60` fps via `getTotalFramesForFps(audioAnalysis, 60)` (while `getFrameAudioState()`, `getSpectrumBars()`, and `buildCodeLines()` normalize by continuous time across `30 | 60 | 120` fps); set `audioFile: "audio/segment.mp3"` (and optional `trackTitle` / `fileName`) in `src/Root.tsx` or via `--props=./props.json`.
5. Preview in `npm run dev`, inspect stills (`npx remotion still Goal2CodingLyrics outputs/still-120.png --frame=120`), then render (`outputs/` is created automatically if missing):
   ```bash
   npx remotion render Goal2CodingLyrics outputs/goal2-coding-lyrics.mp4 --codec=h264 --pixel-format=yuv420p
   ```
6. Verify video and audio streams:
   ```bash
   ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 outputs/goal2-coding-lyrics.mp4
   ```

## Windows Tips

- **Pass props via file, not inline JSON:** Windows `cmd.exe` mangles nested quotes in `--props='{"appName":"Demo"}'`. Always write a file and run `--props=./props.json`.
- **Use `--pixel-format=yuv420p` for sharing:** Ensures playback across Windows Media Player, QuickTime, iOS, Android, Instagram Reels, and TikTok.
- **No admin symlinks required:** `scripts/sync-skills.mjs` copies skill folders cleanly instead of creating symlinks, so `npm run skills:sync` works without Windows Developer Mode or elevation.
- **Check audio loudness after render:**
  ```cmd
  ffmpeg -i outputs\goal2-coding-lyrics.mp4 -af volumedetect -f null NUL
  ```

## License & Third-Party Notices

This repository's starter code, orchestrator skills, and scripts are MIT-licensed ([LICENSE](LICENSE)). Bundled third-party skills and Remotion runtime dependencies remain governed by their upstream licenses — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
