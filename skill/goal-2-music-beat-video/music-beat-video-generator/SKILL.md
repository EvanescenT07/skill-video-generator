---
name: music-beat-video-generator
description: End-to-end Remotion workflow to turn a user-supplied MP3 track, start/end timestamps, and lyrics/style direction into a beat-synced, audio-muxed 9:16 H.264 MP4.
version: 1.0.0
---

# Music Beat Video Generator (Goal 2 Orchestrator)

Use this skill whenever a user supplies an audio track (`.mp3`, `.wav`, `.m4a`, or `.ogg`), a timestamp range (`start` to `end`), and optional lyrics or visual styling instructions to produce a beat-reactive 9:16 vertical video (`1080x1920`, `30fps`) in Remotion.

## Companion Skills & Runtime Prerequisites

Ensure repository skills are synced first (`npm run skills:sync` or `npm run skills:sync:goal2`). Pair this orchestrator with:

- **Remotion engineering:** `remotion-markup`, `remotion-multimedia`, `remotion-studio`, `remotion-render`, `remotion-best-practices`.
- **Required local tools:** Node.js + npm (`npm install`), `ffmpeg` + `ffprobe` on `PATH`, and Python 3 with audio analysis dependencies installed (`pip install -r scripts/requirements-audio.txt`).

## Target Repository Layout

- `references/` — Optional gitignored local root for user-managed source materials (audio tracks, lyrics files, visual mood notes). Never assumed as a default path; inspect only path(s) explicitly attached in the user's prompt.
- `public/audio/` — Remotion runtime staging folder for trimmed audio (`public/audio/<slug>/segment.mp3`, gitignored via `public/audio/*/` and `public/audio/*.mp3` so personal/copyrighted audio is never committed).
- `scripts/analyze-audio.py` — Trims audio cleanly via `ffmpeg` and extracts locked BPM beats, onsets, 30fps energy bands, and phrase timings.
- `scripts/local/` — Gitignored folder for per-project helper scripts.
- `src/projects/<slug>/` — Gitignored per-project folder holding generated `audio-analysis.json`, custom lyric wrappers, and `compositions.tsx` (auto-discovered by `src/Root.tsx`).
- `src/goal-2-music-video/` & `src/Root.tsx` — Tracked starter template (`Goal2CodingLyrics`, `1080x1920`, `30fps`); keep clean unless explicitly updating the starter.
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
   - `--fps <int>` — Target frame rate for frame-indexed beat/phrase outputs (default `30`).
   - `--keep-wav` — Retain the intermediate PCM WAV alongside the cut MP3 for waveform inspection.
4. Outputs generated:
   - `public/audio/<slug>/segment.mp3` (`48000 Hz`, stereo, `192k` MP3).
   - `src/projects/<slug>/audio-analysis.json` containing `sourceFile`, `durationSec`, `totalFrames30`, `bpm`, locked `beats[]`, `onsets[]`, `frameEnergy30fps[]` (`rms`, `bass`, `subBass`, `vocal`, `isPeak`), and `phrases[]`.

### Step 2: Audit Beat Lock, Sub-Phrases & Quiet Phrase Endings

Before editing UI code, run every beat-sync check in [references/beat-sync-checklist.md](references/beat-sync-checklist.md):

- **Lock tempo to bass attacks (`20-180Hz`):** Verify `bpm` and `beats[]` lock consistently against bass-band attacks instead of drifting on rubato or acoustic sections (never blindly trust raw `librosa.beat_track` intervals).
- **Split multi-clause lines into `subPhrases`:** Whenever a vocal line pauses for an instrumental breath (`>= 0.35s`), split it into `subPhrases` so the typing cursor holds during silence and resumes on the next vocal onset.
- **Guard against the `-28 dB` silence-threshold trap:** Check soft or breathy phrase endings so trailing words are not truncated early by high silence cutoffs; extend `endSec` to the actual vocal tail.
- **Verify 9:16 safe area:** Keep all editor text, HUD metadata, and spectrum bars inside `[80..1000, 240..1560]` (`80px` side padding, `240px` top clearance, `360px` bottom clearance) even at peak downbeat zoom.

### Step 3: Wire Lyrics, Styling & Audio in `src/projects/<slug>/compositions.tsx`

1. **Keep tracked starter files clean:** Never overwrite `src/Root.tsx` or `src/goal-2-music-video/data/*` unless explicitly modifying the starter template. Put generated project files in gitignored `src/projects/<slug>/` and helper scripts in `scripts/local/`.
2. **Customize `codeLines` and register `<Composition>` in `src/projects/<slug>/compositions.tsx`:**
   - Import `analysisData` (`as AudioAnalysisData`) from `./audio-analysis.json` and call `buildCodeLines(analysisData)` from `../../goal-2-music-video/data/lyric-code-script` (customizing `prefixTokens`, `suffixText`, `hudTag`, `isEmotionalPeak` as needed).
   - Wrap `<CodingLyricsReels {...props} analysisData={analysisData} codeLines={codeLines} />` and export `ProjectCompositions: React.FC` with `audioFile: "audio/<slug>/segment.mp3"`, `bpm: analysisData.bpm`, `durationInFrames={analysisData.totalFrames30}`, plus matching `trackTitle`, `fileName`, colors, `cameraIntensity`, and `glowIntensity`. `src/Root.tsx` auto-discovers it cleanly.

### Step 4: Lint, Preview, Inspect Stills, Render & Verify Audio Streams

1. **Static validation:**
   ```bash
   npm run lint
   npx remotion compositions
   ```
2. **Live sync preview:** Launch Remotion Studio (`npm run dev`) to scrub beats, confirm vocal-to-character alignment, and check camera recoil on downbeats.
3. **Inspect key stills before exporting full video:** Ensure `outputs/` exists (created automatically by Remotion/the skill if missing, or created manually by the user beforehand), then render and inspect stills:
   ```bash
   npx remotion still <ProjectCompositionId> outputs/still-intro.png --frame=30
   npx remotion still <ProjectCompositionId> outputs/still-lyric.png --frame=120
   npx remotion still <ProjectCompositionId> outputs/still-peak.png --frame=210
   ```
   Visually verify zero overflow outside `[80..1000, 240..1560]`, sharp syntax legibility, and balanced glow contrast.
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
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `30/1` fps.
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration matching video within `<= 0.1s`.
   - Audible loudness: `volumedetect` shows valid signal (`max_volume > -12 dB`, never silent `-91 dB`).
