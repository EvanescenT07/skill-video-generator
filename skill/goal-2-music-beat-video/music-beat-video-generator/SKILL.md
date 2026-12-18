---
name: music-beat-video-generator
description: End-to-end Remotion workflow to turn a user-supplied audio track, start/end timestamps, and lyrics/custom visual theme direction into a beat-synced, audio-muxed H.264 MP4 (9:16 default, or 16:9 / 1:1).
version: 1.2.0
---

# Music Beat Video Generator (Goal 2 Orchestrator)

Use this skill whenever a user supplies an audio track (`.mp3`, `.wav`, `.m4a`, or `.ogg`), a timestamp range (`start` to `end`), and optional lyrics or custom visual theme instructions to produce a beat-reactive video (`1080x1920` 9:16 default, or `16:9` / `1:1` when requested) at **`60fps` default** (matching TikTok/Reels/Shorts native playback) or flexible **`30 | 60 | 120 fps`** in Remotion. *(Note on `120fps`: 4x render cost vs `30fps`, and social platforms transcode uploads down to `60fps`.)* The beat-sync engine (`scripts/analyze-audio.py` + `audio-math.ts`) is **theme-agnostic** and supports any custom visual aesthetic (kinetic typography, editorial, cinematic ballad, vinyl/cover-art, retro VHS, 3D visualizer, collage, or the optional `CodingLyricsReels` starter preset).

## Companion Skills & Runtime Prerequisites

Ensure repository skills are synced first (`npm run skills:sync` or `npm run skills:sync:goal2`). Pair this orchestrator with:

- **Motion direction & style system (principles only, never Creator MCP or non-Remotion output):** `motion-design` (Disney/UI timing, easing curves, motion personalities, arcs, anticipation/follow-through, spatial hierarchy translated into Remotion) and `remotion-style-system` (`VideoStylePreset`, `SurfaceOverlay`, `src/shared/safe-area.ts`, Style-Frame-First gate).
- **Speech-only VO boundary:** `remotion-voiceover` (Kokoro/Edge/ElevenLabs TTS) is **speech-only** and MUST NOT be used for singing vocals; `scripts/analyze-audio.py` remains the Goal 2 beat/vocal engine. Use `remotion-voiceover` in Goal 2 only if a spoken intro/outro tag is explicitly requested (never use `kokorottsai.com`).
- **Remotion engineering:** `remotion-markup`, `remotion-multimedia`, `remotion-studio`, `remotion-render`, `remotion-best-practices`.
- **Required local tools:** Node.js + npm (`npm install`), `ffmpeg` + `ffprobe` on `PATH`, and Python 3 with audio analysis dependencies installed (`pip install -r scripts/requirements-audio.txt`).

## Target Repository Layout

- `references/` — Optional gitignored local root for user-managed source materials (audio tracks, lyrics files, artwork, mood notes). Never assumed as a default path; inspect only path(s) explicitly attached in the user's prompt.
- `public/audio/` — Remotion runtime staging folder for trimmed audio (`public/audio/<slug>/segment.mp3`, gitignored via `public/audio/*/` and `public/audio/*.mp3` so personal/copyrighted audio is never committed).
- `public/ui/<slug>/` — Optional gitignored staging folder for attached cover art, textures, or background clips used by custom themes (`staticFile("ui/<slug>/...")`).
- `public/fonts/<slug>/` — Gitignored local font staging folder for user-supplied `.ttf`/`.otf`/`.woff2` font files loaded via `@remotion/fonts` (`src/shared/typography.ts` `loadLocalFontSpec()`).
- `src/shared/` — Reusable camera, typography, safe-area & style primitives (`CameraRig3D.tsx`, `typography.ts`, `safe-area.ts` (`SAFE_AREA_9_16`, `SAFE_AREA_16_9`, `SAFE_AREA_1_1`, `getSafeAreaForDimensions()`), and `styles/` (`VideoStylePreset`, `getVideoStylePreset()`, `mergeCustomStylePreset()`, `<SurfaceOverlay>`)).
- `scripts/analyze-audio.py` — Trims audio cleanly via `ffmpeg` and extracts locked BPM beats, onsets, `30fps` + target-FPS energy bands (`frameEnergy`, `totalFrames30`, `totalFrames60`, `totalFrames120`), and phrase timings (`--fps 60` default, supports `30 | 60 | 120`).
- `scripts/local/` — Gitignored folder for per-project helper scripts.
- `src/projects/<slug>/` — Gitignored per-project folder holding generated `audio-analysis.json`, custom theme components/schema, and `compositions.tsx` (auto-discovered by `src/Root.tsx`).
- `src/goal-2-music-video/` & `src/Root.tsx` — Reusable time-based beat-sync helpers (`utils/audio-math.ts` `getTotalFramesForFps()`, `getFrameAudioState()`, `getSpectrumBars()`, plus `types/coding-lyrics.ts`) & optional `Goal2CodingLyrics` (`CodingLyricsReels` at `60fps`) starter preset; keep clean unless explicitly updating the starter.
- `outputs/` — Final rendered MP4s and verification stills (gitignored; users can create manually or let the skill/Remotion CLI create it automatically).

---

## End-to-End Pipeline

### Step 1: Trim Audio & Generate Beat/Energy Analysis JSON

1. Require user-attached source path(s) with no default path; if no source path is attached, an attached path is missing/unreadable, or an attached folder contains `0` or `> 1` audio files without disambiguation, **halt and ask the user** before proceeding (anti-hallucination guard). Keep attached source files (`references/...`) read-only and pass `--input <attached-audio-path>` directly to `scripts/analyze-audio.py`.
2. If the user supplied timed lyrics, author a temporary `lyrics.json` array (keep personal lyrics out of git) using segment-relative timestamps (`0.0` = cut start):
   ```json
   [
     {
       "startSec": 0.85,
       "endSec": 3.45,
       "text": "First lyric phrase",
       "subPhrases": [
         { "startSec": 0.85, "endSec": 1.90, "text": "First lyric" },
         { "startSec": 2.35, "endSec": 3.45, "text": "phrase" }
       ]
     }
   ]
   ```
3. Run the audio analysis script against the resolved attached audio path, writing into gitignored per-project paths:
   ```bash
   python scripts/analyze-audio.py \
     --input <attached-audio-path> \
     --start <MM:SS> \
     --end <MM:SS> \
     --out-audio public/audio/<slug>/segment.mp3 \
     --out-json src/projects/<slug>/audio-analysis.json \
     [--lyrics lyrics.json]
   ```
   Optional flags:
   - `--bpm <float>` — Manual BPM override if automatic grid locking picks half-time/double-time on sparse intros.
   - `--fps <30|60|120>` — Target composition frame rate (default `60`; emits `totalFrames30`, `totalFrames60`, `totalFrames120`, `frameEnergy30fps[]`, plus `frameEnergy[]`, `totalFrames`, and `fps` when `fps != 30`). Note `120fps` carries 4x render cost vs `30fps` and social platforms transcode uploads down to `60fps`.
   - `--keep-wav` — Retain the intermediate PCM WAV alongside the cut MP3 for waveform inspection.
4. Outputs generated:
   - `public/audio/<slug>/segment.mp3` (`48000 Hz`, stereo, `192k` MP3).
   - `src/projects/<slug>/audio-analysis.json` containing `sourceFile`, `durationSec`, `totalFrames30`, `totalFrames60`, `totalFrames120`, `bpm`, locked `beats[]`, `onsets[]`, `frameEnergy30fps[]` / `frameEnergy[]` (`rms`, `bass`, `subBass`, `vocal`, `isPeak`), and `phrases[]`.

### Step 2: Audit Beat Lock, Sub-Phrases & Quiet Phrase Endings

Before editing UI code, run every beat-sync check in [references/beat-sync-checklist.md](references/beat-sync-checklist.md):

- **Lock tempo to bass attacks (`20-180Hz`):** Verify `bpm` and `beats[]` lock consistently against bass-band attacks instead of drifting on rubato or acoustic sections (never blindly trust raw `librosa.beat_track` intervals).
- **Split multi-clause lines into `subPhrases`:** Whenever a vocal line pauses for an instrumental breath (`>= 0.35s`), split it into `subPhrases` so the typing cursor holds during silence and resumes on the next vocal onset.
- **Guard against the `-28 dB` silence-threshold trap:** Check soft or breathy phrase endings so trailing words are not truncated early by high silence cutoffs; extend `endSec` to the actual vocal tail.
- **Verify safe area (`src/shared/safe-area.ts`):** Use `SAFE_AREA_9_16` (`[80..1000, 240..1560]` on `1080x1920`), `SAFE_AREA_16_9` (`[120..1800, 100..980]` on `1920x1080`), or `getSafeAreaForDimensions(width, height)` so all focal lyrics, typography, HUD/overlays, artwork, and visualizers stay inside bounds even at peak downbeat zoom.

### Step 3: Build Custom Visual Theme (or Optional Starter Preset) in `src/projects/<slug>/`

1. **Keep tracked starter files clean:** Never overwrite `src/Root.tsx` or `src/goal-2-music-video/data/*` unless explicitly modifying the starter template. Put generated project files in gitignored `src/projects/<slug>/` and helper scripts in `scripts/local/`. Set composition `fps` (`60` default, or `30`/`120` when requested) and `durationInFrames={getTotalFramesForFps(analysisData, fps)}`.
2. **Choose visual stage matching the user's prompt & attached mood assets:**
   - **Path A — Custom Theme (Default):** Pick a matching `VideoStylePreset` via `getVideoStylePreset()` (`src/shared/styles/presets.ts`, e.g., `neon-synth`, `retro-film-crt`, `minimal-ballad`, `kinetic-flash`, `dark-tech-keynote`) or fork one with `mergeCustomStylePreset()` in gitignored `src/projects/_styles/<brand>.ts`, and layer `<SurfaceOverlay preset={stylePreset} />` for deterministic grain/vignette/scanline polish. Build bespoke deterministic Remotion components + Zod schema + `compositions.tsx` (`export const ProjectCompositions: React.FC`) in `src/projects/<slug>/` implementing the exact aesthetic requested. Stage any attached cover art/clips selectively into `public/ui/<slug>/`.
     - **Style-Frame-First Gate (`remotion-style-system`):** Author the primary lyric hero frame first, run `npm run lint`, render `npx remotion still <ProjectCompositionId> outputs/style-frame.png --frame=<N>`, and inspect palette contrast, font loading, `<SurfaceOverlay>` subtlety, and safe-area margins before expanding all scenes.
     - **Reference-Grade Smooth 3D Camera & Optical Polish:** Recommend `src/shared/CameraRig3D.tsx` for one continuous 2.5D/3D virtual stage: critically-damped `spring()` follow, multi-pane whip-pans without hard cuts (`CameraWaypoint` cubic-bezier sweeps), gentle beat recoil, optional `<HtmlInCanvasMotionBlur>` (`@remotion/motion-blur`) during fast camera sweeps, subtle active-lyric bloom/glow, and an optical vignette.
     - **Beat-Synced Engine Binding:** Consume `audio-analysis.json` (`as AudioAnalysisData`) via time-based `getFrameAudioState(frame, analysisData, fps)` and `getSpectrumBars(frame, barCount, audioState, analysisData, fps)` from `../../goal-2-music-video/utils/audio-math`, synchronize lyrics from `phrases[]`/`subPhrases[]`, and play `<Audio src={staticFile("audio/<slug>/segment.mp3")} />`. **Do NOT force the code-editor aesthetic.**
     - **Flexible Typography Contract:** Support user-specified `font:` roles (`display`, `lyric`, `mono`, `accentItalic`) via `@remotion/google-fonts/<PascalCase>` or local `.ttf`/`.otf`/`.woff2` staged into gitignored `public/fonts/<slug>/` via `@remotion/fonts` (`loadLocalFontSpec()` from `src/shared/typography.ts`).
   - **Path B — Coding-Lyrics Starter Preset (Optional):** Only wrap `<CodingLyricsReels {...props} analysisData={analysisData} codeLines={codeLines} />` (with `buildCodeLines(analysisData, fps)` from `../../goal-2-music-video/data/lyric-code-script`) when the user specifically requests the coding/IDE aesthetic or asks for the starter preset. `src/Root.tsx` auto-discovers `ProjectCompositions` cleanly.

### Step 4: Lint, Preview, Inspect Stills, Render & Verify Audio Streams

1. **Static validation:**
   ```bash
   npm run lint
   npx remotion compositions
   ```
2. **Live sync preview:** Launch Remotion Studio (`npm run dev`) to scrub beats, confirm vocal-to-character alignment, and check camera recoil on downbeats.
3. **Inspect key stills before exporting full video:** Ensure `outputs/` exists (created automatically by Remotion/the skill if missing, or created manually by the user beforehand), then render and inspect stills (frames shown for `60fps` default; scale `--frame` as `Math.round(sec * fps)`):
   ```bash
   npx remotion still <ProjectCompositionId> outputs/still-intro.png --frame=60
   npx remotion still <ProjectCompositionId> outputs/still-lyric.png --frame=240
   npx remotion still <ProjectCompositionId> outputs/still-peak.png --frame=420
   ```
   Visually verify zero overflow outside the safe area (`[80..1000, 240..1560]` for 9:16), crisp typography, and balanced contrast matching the requested theme.
4. **Render audio-muxed 9:16 H.264 MP4:**
   ```bash
   npx remotion render <ProjectCompositionId> outputs/music-video.mp4 --pixel-format=yuv420p
   ```
   *(Replace `<ProjectCompositionId>` with the ID registered in `src/projects/<slug>/compositions.tsx`, or use `Goal2CodingLyrics` / `npm run render:goal2` when targeting the built-in starter.)*
   On Windows CMD, pass JSON overrides via a file (`--props=./props.json`) instead of single-quoted inline JSON.
5. **Mandatory stream & loudness verification (`ffprobe` + `volumedetect`):**
   ```bash
   ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 outputs/music-video.mp4
   ```
   ```bash
   ffmpeg -i outputs/music-video.mp4 -af volumedetect -f null -
   ```
   *(On Windows CMD, replace `-` with `NUL`: `ffmpeg -i outputs/music-video.mp4 -af volumedetect -f null NUL`.)*
   Confirm:
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `60/1` fps default (or `30/1` / `120/1` matching requested `--fps`).
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration matching video within `<= 0.1s`.
   - Audible loudness: `volumedetect` shows valid signal (`max_volume > -12 dB`, never silent `-91 dB`).
