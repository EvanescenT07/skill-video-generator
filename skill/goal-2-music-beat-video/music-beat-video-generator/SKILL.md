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

- `public/audio/` — Working directory for user audio clips (`segment.mp3` is gitignored so personal/copyrighted audio is never committed).
- `scripts/analyze-audio.py` — Trims audio cleanly via `ffmpeg` and extracts locked BPM beats, onsets, 30fps energy bands, and phrase timings.
- `src/goal-2-music-video/data/audio-analysis.json` — Generated beat/energy/phrase timeline consumed by the composition.
- `src/goal-2-music-video/data/lyric-code-script.ts` — Maps `audioAnalysis.phrases` (and `subPhrases`) into timed code-lyric reveal lines (`CODE_LINES`).
- `src/goal-2-music-video/CodingLyricsReels.tsx` — Main 9:16 composition combining backdrop, 3D tilted code editor, HUD, spectrum analyzer, and conditional `<Audio>`.
- `src/Root.tsx` — Registers `Goal2CodingLyrics` (`1080x1920`, `30fps`, `durationInFrames` driven by `audioAnalysis.totalFrames30`).
- `out/` — Final rendered MP4s and verification stills (gitignored).

---

## End-to-End Pipeline

### Step 1: Trim Audio & Generate Beat/Energy Analysis JSON

1. Place the user's audio file in `public/audio/` or reference its path directly on the CLI.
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
3. Run the audio analysis script:
   ```bash
   python scripts/analyze-audio.py \
     --input <file.mp3> \
     --start <MM:SS> \
     --end <MM:SS> \
     --out-audio public/audio/segment.mp3 \
     --out-json src/goal-2-music-video/data/audio-analysis.json \
     [--lyrics lyrics.json]
   ```
   Optional flags:
   - `--bpm <float>` — Manual BPM override if automatic grid locking picks half-time/double-time on sparse intros.
   - `--fps <int>` — Target frame rate for frame-indexed beat/phrase outputs (default `30`).
   - `--keep-wav` — Retain the intermediate PCM WAV alongside the cut MP3 for waveform inspection.
4. Outputs generated:
   - `public/audio/segment.mp3` (`48000 Hz`, stereo, `192k` MP3).
   - `src/goal-2-music-video/data/audio-analysis.json` containing `sourceFile`, `durationSec`, `totalFrames30`, `bpm`, locked `beats[]`, `onsets[]`, `frameEnergy30fps[]` (`rms`, `bass`, `subBass`, `vocal`, `isPeak`), and `phrases[]`.

### Step 2: Audit Beat Lock, Sub-Phrases & Quiet Phrase Endings

Before editing UI code, run every beat-sync check in [references/beat-sync-checklist.md](references/beat-sync-checklist.md):

- **Lock tempo to bass attacks (`20-180Hz`):** Verify `bpm` and `beats[]` lock consistently against bass-band attacks instead of drifting on rubato or acoustic sections (never blindly trust raw `librosa.beat_track` intervals).
- **Split multi-clause lines into `subPhrases`:** Whenever a vocal line pauses for an instrumental breath (`>= 0.35s`), split it into `subPhrases` so the typing cursor holds during silence and resumes on the next vocal onset.
- **Guard against the `-28 dB` silence-threshold trap:** Check soft or breathy phrase endings so trailing words are not truncated early by high silence cutoffs; extend `endSec` to the actual vocal tail.
- **Verify 9:16 safe area:** Keep all editor text, HUD metadata, and spectrum bars inside `[80..1000, 240..1560]` (`80px` side padding, `240px` top clearance, `360px` bottom clearance) even at peak downbeat zoom.

### Step 3: Wire Lyrics, Styling & Audio in Code

1. **Review `src/goal-2-music-video/data/lyric-code-script.ts`:**
   - `CODE_LINES` dynamically derives from `audioAnalysis.phrases` and converts each phrase's `subPhrases` into discrete `RevealSegment` character windows via `buildPhraseSegments()`.
   - Customize code syntax wrappers (`prefixTokens`, `suffixText`), `hudTag` (`"/ INTRO"`, `"/ LYRIC"`, `"/ PEAK"`, `"/ OUTRO"`), and `isEmotionalPeak` flags to match the user's song structure and aesthetic prompt.
2. **Update `src/Root.tsx` (`Goal2CodingLyrics`):**
   - Set `audioFile: "audio/segment.mp3"` in `defaultProps` (the composition renders `<Audio src={staticFile(audioFile)} />` only when `audioFile.trim().length > 0`).
   - Sync `bpm` to `audioAnalysis.bpm`.
   - Confirm `durationInFrames` uses `audioAnalysis.totalFrames30`.
   - Adjust `trackTitle`, `fileName`, `accentPrimary`, `accentSecondary`, `accentCyan`, `peakCrimson`, `cameraIntensity`, and `glowIntensity` to fit the requested visual mood.

### Step 4: Lint, Preview, Inspect Stills, Render & Verify Audio Streams

1. **Static validation:**
   ```bash
   npm run lint
   npx remotion compositions
   ```
2. **Live sync preview:** Launch Remotion Studio (`npm run dev`) to scrub beats, confirm vocal-to-character alignment, and check camera recoil on downbeats.
3. **Inspect key stills before exporting full video:**
   ```bash
   npx remotion still Goal2CodingLyrics out/still-intro.png --frame=30
   npx remotion still Goal2CodingLyrics out/still-lyric.png --frame=120
   npx remotion still Goal2CodingLyrics out/still-peak.png --frame=210
   ```
   Visually verify zero overflow outside `[80..1000, 240..1560]`, sharp syntax legibility, and balanced glow contrast.
4. **Render audio-muxed 9:16 H.264 MP4:**
   ```bash
   npx remotion render Goal2CodingLyrics out/music-video.mp4 --pixel-format=yuv420p
   ```
   (Or run `npm run render:goal2` to export `out/goal2-coding-lyrics.mp4`.)
   On Windows CMD, pass JSON overrides via a file (`--props=./props.json`) instead of single-quoted inline JSON.
5. **Mandatory stream & loudness verification (`ffprobe` + `volumedetect`):**
   ```bash
   ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 out/music-video.mp4
   ```
   ```bash
   ffmpeg -i out/music-video.mp4 -af volumedetect -f null -
   ```
   *(On Windows CMD, replace `-` with `NUL`: `ffmpeg -i out/music-video.mp4 -af volumedetect -f null NUL`.)*
   Confirm:
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `30/1` fps.
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration matching video within `<= 0.1s`.
   - Audible loudness: `volumedetect` shows valid signal (`max_volume > -12 dB`, never silent `-91 dB`).
