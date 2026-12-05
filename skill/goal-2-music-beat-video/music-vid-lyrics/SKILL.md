---
name: music-vid-lyrics
description: Slash-command workflow bundle for Goal 2 Beat-Synced Music Videos (9:16 1080x1920) in Remotion. Use when invoking /music-vid-lyrics or turning an audio track, MM:SS-MM:SS range, and lyrics or visual direction into a beat-locked H.264 MP4.
argument-hint: "[MM:SS-MM:SS] [lyrics or visual notes]"
version: 1.0.0
---

# /music-vid-lyrics — Beat-Synced Music Video (Goal 2)

Interpret `$ARGUMENTS` as the user's clip time range (`MM:SS-MM:SS` or `--start`/`--end`), source audio track path, lyrics or phrase-timing notes, and visual mood/styling notes. If the audio path or time range is missing, inspect `public/audio/` and ask concise clarifying questions before running audio analysis. Keep personal/copyrighted `.mp3`/`.wav`/`.m4a`/`.ogg` binaries and copyrighted lyric text untracked (never commit them into repository files or hardcode local machine paths).

## 1. Mandatory Skills to Load First

Before modifying `src/goal-2-music-video/` or `src/Root.tsx`, read and follow all required Goal 2 and core Remotion skills in the repository:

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

### Step 2: Analyze & Trim Audio (`scripts/analyze-audio.py`)

1. If lyrics were supplied, prepare a temporary segment-relative `lyrics.json` (`0.0` = cut start):
   - **Split multi-clause lines into `subPhrases`:** Any line containing an instrumental breath or dramatic pause `>= 0.35s` must define `subPhrases` where each `subPhrases[i].text` is an exact in-order substring of `phrase.text` so typing holds cleanly during gaps.
   - **Quiet-tail check (avoid the `-28 dB` silence-threshold trap):** Inspect soft or breathy endings down to `-38 dB`–`-42 dB` decay so `endSec` covers the full sustained vocal tail (`startSec` biased `30–60ms` before loud vowel transients).
2. Run audio trimming and beat-grid extraction:
   ```bash
   python scripts/analyze-audio.py \
     --input <audio-path> \
     --start <MM:SS> \
     --end <MM:SS> \
     --out-audio public/audio/segment.mp3 \
     --out-json src/goal-2-music-video/data/audio-analysis.json \
     [--lyrics <lyrics.json>] \
     [--bpm <float>]
   ```
3. Audit `src/goal-2-music-video/data/audio-analysis.json`:
   - Confirm the **20–180 Hz bass-attack locked BPM grid** (`bpm`, `beats[]` with `beatInBar` and `isDownbeat`) aligns cleanly without half-time/double-time octave errors (re-run with `--bpm <exact>` if needed).
   - Verify `frameEnergy30fps[]`, `phrases[]`, `subPhrases[]`, and quiet-tail `endSec` coverage.

### Step 3: Wire `lyric-code-script.ts` & `src/Root.tsx`

1. Review and customize `src/goal-2-music-video/data/lyric-code-script.ts` (`CODE_LINES`, `buildPhraseSegments()`, code syntax wrappers, `hudTag`, `isEmotionalPeak`).
2. Update `Goal2CodingLyrics` in `src/Root.tsx` (or override via `--props=./props.json`):
   - Set `audioFile: "audio/segment.mp3"`.
   - Match `bpm` to `audioAnalysis.bpm` and keep `durationInFrames={audioAnalysis.totalFrames30}`.
   - Tune `trackTitle`, `fileName`, `accentPrimary`, `accentSecondary`, `accentCyan`, `peakCrimson`, `cameraIntensity`, and `glowIntensity` to match visual direction.
3. Enforce the **`1080x1920` 9:16 safe area `[80..1000, 240..1560]`** (`80px` side padding, `240px` top clearance, `360px` bottom clearance) across the HUD, `EditorStage3D`, lyric display, and `HudAndSpectrum` even on peak downbeat recoil (`isPeak: true`).

### Step 4: Lint, Preview, Inspect Stills & Render Audio-Muxed MP4

1. **Static validation:**
   ```bash
   npm run lint
   npm run compositions
   ```
2. **Interactive Studio preview:** Launch `npm run dev` to scrub beats with audio playback and verify vocal-to-character alignment.
3. **Render & visually inspect key stills (mandatory before MP4 export):**
   ```bash
   npx remotion still Goal2CodingLyrics out/still-intro.png --frame=30
   npx remotion still Goal2CodingLyrics out/still-lyric.png --frame=120
   npx remotion still Goal2CodingLyrics out/still-peak.png --frame=210
   ```
   Confirm all UI and lyrics stay inside `[80..1000, 240..1560]`, typography is crisp, and glow contrast is balanced.
4. **Render audio-muxed MP4:**
   On Windows CMD, pass custom props via `--props=./props.json`, never single-quoted inline JSON.
   ```bash
   npx remotion render Goal2CodingLyrics out/music-video.mp4 --codec=h264 --pixel-format=yuv420p
   ```
   (Or run `npm run render:goal2` to export `out/goal2-coding-lyrics.mp4`.)
5. **Verify streams & loudness (`ffprobe` + `ffmpeg volumedetect`):**
   ```bash
   ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 out/music-video.mp4
   ffmpeg -i out/music-video.mp4 -af volumedetect -f null NUL
   ```
   *(Replace `NUL` with `-` on macOS/Linux.)*
   Confirm:
   - Video stream: `h264`, `yuv420p`, `1080x1920`, `30/1` fps.
   - Audio stream: `aac`, `48000` Hz, `2` channels, duration aligned within `<= 0.1s` of video.
   - Audible mix: `max_volume > -12 dB` (never silent `-91 dB`).
