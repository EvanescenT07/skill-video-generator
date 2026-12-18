---
name: music-vid-lyrics
description: Slash-command workflow bundle for Goal 2 Beat-Synced Music Videos (9:16 1080x1920 default, or 16:9 / 1:1) in Remotion with any custom visual theme or optional coding-lyrics preset. Use when invoking /music-vid-lyrics or turning an audio track, MM:SS-MM:SS range, and lyrics or visual direction into a beat-locked H.264 MP4.
argument-hint: "<source-path...> [MM:SS-MM:SS] [60fps|30fps|120fps] [theme, lyrics, or visual notes]"
version: 1.2.0
---

# /music-vid-lyrics — Beat-Synced Music Video (Goal 2)

Interpret `$ARGUMENTS` as **explicitly attached source path(s)** provided manually by the user (an audio track file or a detailed folder such as `references/<project>/<detail>` containing audio + optional lyrics/visual references), the clip time range (`MM:SS-MM:SS` or `--start`/`--end`), optional aspect ratio (`9:16` `1080x1920` default, or `16:9` / `1:1` when requested), optional frame rate (`60fps` default for silky smoothness matching TikTok/Reels/Shorts native playback; supports `30 | 60 | 120 fps`—note `120fps` incurs 4x render cost vs `30fps` and social platforms transcode uploads down to `60fps`), and the user's **custom visual theme / mood / lyrics / typography direction** (e.g., kinetic typography, editorial minimal, cinematic ballad, vinyl/cover-art, retro VHS, synthwave/neon, 3D visualizer, collage, or coding-lyrics, plus any `font:` specification).

**Strict No-Default-Path Rule (Anti-Hallucination):** Never assume or set a default audio or lyrics path, and never silently scan `references/` or `public/audio/`. If no source path is attached, if an attached path does not exist or cannot be read, if an attached folder contains `0` or `> 1` audio files without specifying which track to use, or if the clip time range is missing, **halt and ask concise clarifying questions** before running audio analysis. Keep attached source files read-only and keep personal/copyrighted `.mp3`/`.wav`/`.m4a`/`.ogg` binaries and copyrighted lyric text untracked (never commit them into repository files or hardcode local machine paths).

**Strict Remotion-Only Precedence Rule:** All Goal 2 deliverables MUST be deterministic Remotion React `.tsx` modules inside gitignored `src/projects/<slug>/`. Use `motion-design` strictly for Disney/UI timing, easing curves, motion personalities (`Playful`/`Premium`/`Corporate`/`Energetic`), arcs, anticipation/follow-through, and spatial hierarchy translated into Remotion `spring()`/`interpolate()`/`Easing.bezier()`/`CameraRig3D` — NEVER redirect MP4 export to LottieFiles Creator MCP or non-Remotion output.

## 1. Mandatory Skills to Load First

Before creating a Goal 2 project under `src/projects/<slug>/` (or editing starter files when explicitly requested), read and follow all required Goal 2 and core Remotion skills in the repository:

1. **Goal 2 Orchestrator & Beat-Sync Checklist:**
   - `skill/goal-2-music-beat-video/music-beat-video-generator/SKILL.md`
   - `skill/goal-2-music-beat-video/music-beat-video-generator/references/beat-sync-checklist.md`
2. **Style System, Motion Principles & Choreography (Remotion-only translation):**
   - `skill/shared-remotion/motion-design/SKILL.md` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy translated into Remotion ONLY — never Creator MCP)
   - `skill/shared-remotion/remotion-style-system/SKILL.md` (`VideoStylePreset`, `SurfaceOverlay`, `src/shared/safe-area.ts`, and mandatory Style-Frame-First gate)
   - `skill/shared-remotion/remotion-voiceover/SKILL.md` *(optional — speech-only; see note below)*
3. **Core Remotion Engineering Skills:**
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
     [--fps <30|60|120>] \
     [--lyrics <lyrics.json>] \
     [--bpm <float>]
   ```
   *(Defaults to `--fps 60`; pass `--fps 30` for faster draft renders or `--fps 120` when explicitly requested, noting the 4x render cost vs 30fps and 60fps social platform transcoding.)*
4. Audit `src/projects/<slug>/audio-analysis.json`:
   - Confirm the **20–180 Hz bass-attack locked BPM grid** (`bpm`, `beats[]` with `beatInBar` and `isDownbeat`) aligns cleanly without half-time/double-time octave errors (re-run with `--bpm <exact>` if needed).
   - Verify `totalFrames60` (plus `totalFrames30` / `totalFrames120` / `totalFrames`), `frameEnergy[]` / `frameEnergy30fps[]`, `phrases[]`, `subPhrases[]`, and quiet-tail `endSec` coverage.

### Step 3: Build Custom Visual Stage (or Optional Starter Preset) in `src/projects/<slug>/`

Keep the **beat-sync engine** (`audio-analysis.json`, `getTotalFramesForFps(analysisData, fps)`, time-based `getFrameAudioState(frame, analysisData, fps)`, `getSpectrumBars(frame, barCount, audioState, analysisData, fps)`, `phrases`/`subPhrases`, quiet-tail timings, and safe areas) strictly separate from the **visual theme**:

1. **Git-isolated workspace:** Build all project files in gitignored `src/projects/<slug>/` (with `compositions.tsx` exporting `ProjectCompositions: React.FC` at `fps={targetFps}` and `durationInFrames={getTotalFramesForFps(analysisData, targetFps)}`, auto-discovered by `src/Root.tsx` via `import.meta.webpackContext`) and put any helper scripts in `scripts/local/`. **Never overwrite tracked `src/Root.tsx` or `src/goal-2-music-video/data/*`** unless explicitly asked to update the starter template.
2. **Choose visual architecture based on user's prompt & attached mood references:**
   - **Path A — Custom Visual Theme (Default whenever user specifies any theme, mood, or visual reference):**
     - **Start from a typed `VideoStylePreset` (`remotion-style-system`):** Pick a matching preset via `getVideoStylePreset()` from `src/shared/styles/presets.ts` (for example `neon-synth`, `retro-film-crt`, `minimal-ballad`, `kinetic-flash`, or `dark-tech-keynote`) or fork a bespoke palette/font/surface spec via `mergeCustomStylePreset()` in gitignored `src/projects/_styles/<brand>.ts`. Layer `<SurfaceOverlay preset={stylePreset} />` for deterministic grain, vignette, scanlines, or grid polish.
     - Build bespoke deterministic Remotion components + Zod schema + `compositions.tsx` inside `src/projects/<slug>/` matching the requested aesthetic (kinetic typography, minimalist editorial, cinematic ballad, vinyl/cover-art, retro VHS/film, synthwave/neon, collage, 3D WebGL visualizer, etc.). **Do NOT force the code-editor UI.**
     - **Reference-Grade Smooth 3D Camera & Optical Polish:** Recommend `src/shared/CameraRig3D.tsx` for one continuous 2.5D/3D virtual stage featuring critically-damped `spring()` follow, multi-pane whip-pans without hard cuts, gentle beat recoil, optional `<HtmlInCanvasMotionBlur>` (`@remotion/motion-blur`) during fast camera sweeps, subtle active-lyric bloom/glow, and an optical vignette.
     - If the attached source path includes artwork, cover images, textures, or background clips, selectively copy only runtime media into `public/ui/<slug>/` (`staticFile("ui/<slug>/...")`).
     - Drive lyric reveals (`phrases`/`subPhrases`), camera recoil, lighting/glow, particles, and beat-reactive motion purely from `useCurrentFrame()`, `useVideoConfig().fps`, `getFrameAudioState(frame, analysisData, fps)`, and `getSpectrumBars(frame, barCount, audioState, analysisData, fps)` (zero CSS transitions or `@keyframes`).
     - **Flexible Typography Contract:** Honor user-specified `font:` roles (`display`, `lyric`, `mono`, `accentItalic`) via `@remotion/google-fonts/<PascalCase>` or custom `.ttf`/`.otf`/`.woff2` staged into gitignored `public/fonts/<slug>/` via `@remotion/fonts` (`loadLocalFontSpec()` from `src/shared/typography.ts`). Include `<Audio src={staticFile("audio/<slug>/segment.mp3")} />` (from `@remotion/media` or `remotion`).
     - **Speech-only TTS boundary:** Kokoro (`kokoro-onnx`) and Edge TTS (`edge-tts`) are **speech-only** and MUST NOT be used to generate singing vocals. Keep `scripts/analyze-audio.py` as the Goal 2 beat/vocal engine; use `remotion-voiceover` strictly if the user explicitly asks for a spoken intro/outro tag or DJ drop (and never visit `kokorottsai.com` / `kokorotts.net`).
   - **Path B — Coding-Lyrics Starter Preset (Optional):**
     - Only wrap `<CodingLyricsReels {...props} analysisData={analysisData} codeLines={codeLines} />` (deriving `codeLines` via `buildCodeLines(analysisData, fps)` from `../../goal-2-music-video/data/lyric-code-script`) when the user explicitly requests the coding/IDE aesthetic or asks for the starter preset.
3. **Enforce platform safe areas (`src/shared/safe-area.ts`):** Use `SAFE_AREA_9_16` / `SAFE_AREA_16_9` / `getSafeAreaForDimensions(width, height)` to keep all focal lyrics, typography, HUD/overlays, artwork, and visualizers inside `[80..1000, 240..1560]` on 9:16 `1080x1920` (or `[120..1800, 100..980]` on 16:9 `1920x1080`), even on peak downbeat recoil (`isPeak: true`).
4. **Style-Frame-First Gate (`remotion-style-system`):** Build the hero lyric/visual beat first, run `npm run lint`, render `npx remotion still <ProjectCompositionId> outputs/style-frame.png --frame=<N>`, and visually inspect contrast, font loading, `<SurfaceOverlay>` texture, and safe-area clearance **before** authoring all remaining scenes.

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
   npx remotion still <ProjectCompositionId> outputs/still-intro.png --frame=60
   npx remotion still <ProjectCompositionId> outputs/still-lyric.png --frame=240
   npx remotion still <ProjectCompositionId> outputs/still-peak.png --frame=420
   ```
   *(Example frames shown for `60fps` default; scale `--frame` as `Math.round(sec * fps)` for `30fps` or `120fps`.)*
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
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `60/1` fps default (or `30/1` / `120/1` matching requested `--fps`).
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration aligned within `<= 0.1s` of video.
   - Audible mix: `max_volume > -12 dB` (never silent `-91 dB`).
