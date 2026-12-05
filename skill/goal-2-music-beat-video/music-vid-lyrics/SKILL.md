---
name: music-vid-lyrics
description: Slash-command workflow bundle for Goal 2 Beat-Synced Music Videos (9:16 1080x1920 default, or 16:9 / 1:1) in Remotion with any custom visual theme or optional coding-lyrics preset. Use when invoking /music-vid-lyrics or turning an audio track, MM:SS-MM:SS range, and lyrics or visual direction into a beat-locked H.264 MP4.
argument-hint: "<source-path...> [MM:SS-MM:SS] [theme, lyrics, or visual notes]"
version: 1.0.0
---

# /music-vid-lyrics — Beat-Synced Music Video (Goal 2)

Interpret `$ARGUMENTS` as **explicitly attached source path(s)** provided manually by the user (an audio track file or a detailed folder such as `references/<project>/<detail>` containing audio + optional lyrics/visual references), the clip time range (`MM:SS-MM:SS` or `--start`/`--end`), optional aspect ratio (`9:16` `1080x1920` default, or `16:9` / `1:1` when requested), and the user's **custom visual theme / mood / lyrics direction** (e.g., kinetic typography, editorial minimal, cinematic ballad, vinyl/cover-art, retro VHS, synthwave/neon, 3D visualizer, collage, or coding-lyrics).

**Strict No-Default-Path Rule (Anti-Hallucination):** Never assume or set a default audio or lyrics path, and never silently scan `references/` or `public/audio/`. If no source path is attached, if an attached path does not exist or cannot be read, if an attached folder contains `0` or `> 1` audio files without specifying which track to use, or if the clip time range is missing, **halt and ask concise clarifying questions** before running audio analysis. Keep attached source files read-only and keep personal/copyrighted `.mp3`/`.wav`/`.m4a`/`.ogg` binaries and copyrighted lyric text untracked (never commit them into repository files or hardcode local machine paths).

## 1. Mandatory Skills to Load First

Before creating a Goal 2 project under `src/projects/<slug>/` (or editing starter files when explicitly requested), read and follow all required Goal 2 and core Remotion skills in the repository:

1. **Goal 2 Orchestrator & Beat-Sync Checklist:**
   - `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md`
   - `skill/goal-2-music-beat-video/music-beat-video-generator/references/beat-sync-checklist.md`
2. **Core Remotion Engineering Skills:**
   - `skill/shared-remotion/remotion-multimedia/SKILL.md`
   - `skill/shared-remotion/remotion-markup/SKILL.md`
   - `skill/shared-remotion/remotion-create/SKILL.md`
   - `skill/shared-remotion/remotion-studio/SKILL.md`
   - `skill/shared-remotion/remotion-render/SKILL.md`
   - `skill/shared-remotion/remotion-best-practices/SKILL.md`

## 2. Execution Workflow

### Step 1: Verify Skill Sync & Audio Prerequisites

1. Verify mirrored workspace skills are synced:
   ```bash
   node scripts/sync-skills.mjs --check
   ```
   If missing or out of sync, run `npm run skills:sync` (or `npm run skills:sync:goal2`).
2. Confirm `ffmpeg`, `ffprobe`, and Python audio DSP packages (`pip install -r scripts/requirements-audio.txt`) are available.

### Step 2: Inspect Attached Source Path(s) & Analyze Audio (`scripts/analyze-audio.py`)

1. Inspect **only** the user-attached source path(s) (recursively if a folder is attached) in read-only mode to locate the audio track (`.mp3`/`.wav`/`.m4a`/`.flac`/`.ogg`), optional lyrics files (`.json`/`.lrc`/`.srt`/`.txt`/`.md`), and optional visual mood notes/images. Never invent lyrics or load unattached files.
2. If lyrics were supplied (in the prompt or inside the attached source path), prepare a temporary segment-relative `lyrics.json` (`0.0` = cut start):
   - **Split multi-clause lines into `subPhrases`:** Any line containing an instrumental breath or dramatic pause `>= 0.35s` must define `subPhrases` where each `subPhrases[i].text` is an exact in-order substring of `phrase.text` so typing holds cleanly during gaps.
   - **Quiet-tail check (avoid the `-28 dB` silence-threshold trap):** Inspect soft or breathy endings down to `-38 dB`–`-42 dB` decay so `endSec` covers the full sustained vocal tail (`startSec` biased `30–60ms` before loud vowel transients).
3. Pass the resolved attached audio path directly to `scripts/analyze-audio.py` targeting gitignored per-project outputs (`public/audio/<slug>/segment.mp3` and `src/projects/<slug>/audio-analysis.json`) so tracked starter files stay untouched:
   ```bash
   python scripts/analyze-audio.py \
     --input <attached-audio-path> \
     --start <MM:SS> \
     --end <MM:SS> \
     --out-audio public/audio/<slug>/segment.mp3 \
     --out-json src/projects/<slug>/audio-analysis.json \
     [--lyrics <lyrics.json>] \
     [--bpm <float>]
   ```
4. Audit `src/projects/<slug>/audio-analysis.json`:
   - Confirm the **20–180 Hz bass-attack locked BPM grid** (`bpm`, `beats[]` with `beatInBar` and `isDownbeat`) aligns cleanly without half-time/double-time octave errors (re-run with `--bpm <exact>` if needed).
   - Verify `frameEnergy30fps[]`, `phrases[]`, `subPhrases[]`, and quiet-tail `endSec` coverage.

### Step 3: Build Custom Visual Stage (or Optional Starter Preset) in `src/projects/<slug>/`

Keep the **beat-sync engine** (`audio-analysis.json`, `getFrameAudioState(frame, analysisData)`, `getSpectrumBars(...)`, `phrases`/`subPhrases`, quiet-tail timings, and safe areas) strictly separate from the **visual theme**:

1. **Git-isolated workspace:** Build all project files in gitignored `src/projects/<slug>/` (with `compositions.tsx` exporting `ProjectCompositions: React.FC`, auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`) and put any helper scripts in `scripts/local/`. **Never overwrite tracked `src/Root.tsx` or `src/goal-2-music-video/data/*`** unless explicitly asked to update the starter template.
2. **Choose visual architecture based on user's prompt & attached mood references:**
   - **Path A — Custom Visual Theme (Default whenever user specifies any theme, mood, or visual reference):**
     - Build bespoke deterministic Remotion components + Zod schema + `compositions.tsx` inside `src/projects/<slug>/` matching the requested aesthetic (kinetic typography, minimalist editorial, cinematic ballad, vinyl/cover-art, retro VHS/film, synthwave/neon, collage, 3D WebGL visualizer, etc.). **Do NOT force the code-editor UI.**
     - If the attached source path includes artwork, cover images, textures, or background clips, selectively copy only runtime media into `public/ui/<slug>/` (`staticFile("ui/<slug>/...")`).
     - Drive lyric reveals (`phrases`/`subPhrases`), camera recoil, lighting/glow, particles, and beat-reactive motion purely from `useCurrentFrame()`, `getFrameAudioState(frame, analysisData)`, and `getSpectrumBars(...)` (zero CSS transitions or `@keyframes`).
     - Load matching fonts via `@remotion/google-fonts/*` and include `<Audio src={staticFile("audio/<slug>/segment.mp3")} />` (from `@remotion/media` or `remotion`).
   - **Path B — Coding-Lyrics Starter Preset (Optional):**
     - Only wrap `<CodingLyricsReels {...props} analysisData={analysisData} codeLines={codeLines} />` (deriving `codeLines` via `buildCodeLines(analysisData)` from `../../goal-2-music-video/data/lyric-code-script`) when the user explicitly requests the coding/IDE aesthetic or asks for the starter preset.
3. **Enforce platform safe areas:** Keep all focal lyrics, typography, HUD/overlays, artwork, and visualizers inside `[80..1000, 240..1560]` on 9:16 `1080x1920` (or `[120..1800, 100..980]` on 16:9 `1920x1080`), even on peak downbeat recoil (`isPeak: true`).

### Step 4: Lint, Preview, Inspect Stills & Render Audio-Muxed MP4

1. **Static validation:**
   ```bash
   npm run lint
   npm run compositions
   ```
2. **Interactive Studio preview:** Launch `npm run dev` to scrub beats with audio playback and verify vocal-to-character alignment.
3. **Render & visually inspect key stills (mandatory before MP4 export):**
   Ensure `outputs/` exists (Remotion auto-creates parent directories, or create it via `if not exist outputs mkdir outputs` on Windows CMD / `mkdir -p outputs` on macOS/Linux; users may also create `outputs/` manually beforehand).
   ```bash
   npx remotion still <ProjectCompositionId> outputs/still-intro.png --frame=30
   npx remotion still <ProjectCompositionId> outputs/still-lyric.png --frame=120
   npx remotion still <ProjectCompositionId> outputs/still-peak.png --frame=210
   ```
   Confirm all focal visual layers and lyrics stay inside the target safe area (`[80..1000, 240..1560]` for 9:16), typography is crisp, and visual contrast matches the requested theme.
4. **Render audio-muxed MP4:**
   On Windows CMD, pass custom props via `--props=./props.json`, never single-quoted inline JSON.
   ```bash
   npx remotion render <ProjectCompositionId> outputs/music-video.mp4 --codec=h264 --pixel-format=yuv420p
   ```
   *(Replace `<ProjectCompositionId>` with the ID registered in `src/projects/<slug>/compositions.tsx`, or use `Goal2CodingLyrics` / `npm run render:goal2` when targeting the built-in starter.)*
5. **Verify streams & loudness (`ffprobe` + `ffmpeg volumedetect`):**
   ```bash
   ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 outputs/music-video.mp4
   ffmpeg -i outputs/music-video.mp4 -af volumedetect -f null NUL
   ```
   *(Replace `NUL` with `-` on macOS/Linux.)*
   Confirm:
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `30/1` fps.
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration aligned within `<= 0.1s` of video.
   - Audible mix: `max_volume > -12 dB` (never silent `-91 dB`).
