# Goal 2 Beat-Sync & Audio Verification Checklist

Production lessons learned from real music-video renders. Verify every item below before rendering the final MP4.

---

## 1. Consistent Locked BPM Grid vs Raw `librosa.beat_track`

- **Failure mode:** Relying on raw `librosa.beat_track` timestamps on acoustic, ballad, ambient, or rubato passages produces uneven inter-beat intervals and phase drift. Camera recoil, glow pulses, and downbeat highlights feel sloppy or stutter mid-bar.
- **Required approach:**
  - Fit a constant-tempo locked BPM grid phase-aligned to **bass-band (`20–180Hz`) attack peaks** (`scripts/analyze-audio.py` does this automatically by default).
  - Verify there is no half-time / double-time octave error (e.g., `68 BPM` detected instead of `136 BPM`). If the song has a drumless intro or complex syncopation, measure the true pulse and pass `--bpm <exact>` explicitly.
  - Confirm `beats[]` entries carry clean `beatInBar` (`0..3`) and `isDownbeat` (`beatInBar === 0`) markers so bar-one accents hit on structural downbeats rather than off-beats.

---

## 2. Splitting Long Lines into `subPhrases`

- **Failure mode:** A single lyric line spanning a `3–5s` window with a `0.5–1.5s` instrumental pause in the middle will linearly type characters right through the silence if represented only by `(startSec, endSec)`.
- **Required approach:**
  - Any line with an internal breath, instrumental fill, or dramatic hold (`>= 0.35s` gap) must define a `subPhrases` array inside `lyrics.json`:
    ```json
    {
      "startSec": 4.10,
      "endSec": 7.90,
      "text": "Hold the line until the beat returns",
      "subPhrases": [
        { "startSec": 4.10, "endSec": 5.35, "text": "Hold the line" },
        { "startSec": 6.20, "endSec": 7.90, "text": "until the beat returns" }
      ]
    }
    ```
  - Ensure each `subPhrases[i].text` is an exact in-order substring of `phrase.text` so `buildPhraseSegments()` in `src/goal-2-music-video/data/lyric-code-script.ts` computes exact `[charStart, charEnd]` windows without skipping characters.
  - Result: the typing cursor reveals the first clause, pauses cleanly during the musical gap, and resumes on the exact entry frame of the second clause.

---

## 3. Quiet Phrase Endings & The `-28 dB` Threshold Trap

- **Failure mode:** Automated silence/VAD detectors using a `-28 dB` (or higher) threshold cut off soft sung tails, whispery endings, and trailing consonants `200ms–600ms` too early. On screen, the active lyric dims or finishes typing while the vocalist is still sustaining the final syllable.
- **Required approach:**
  - Never trust an automated `-28 dB` cutoff for phrase end times on expressive or acoustic vocals.
  - Inspect vocal decay (`frameEnergy[].vocal` / `frameEnergy30fps[].vocal`) down to `-38 dB` to `-42 dB` (or scrub with audio enabled in `npm run dev` Remotion Studio) and set `endSec` where the sustained tail genuinely settles into the mix.
  - On phrase onset, bias `startSec` `30–60ms` (2–4 frames at `60fps`, or 1–2 frames at `30fps`) ahead of the loudest vowel transient so initial consonants appear in sync with human auditory perception.

---

## 4. 9:16 TikTok / Instagram Reels Safe Area Enforcement

Every visible UI element—active lyrics, kinetic typography, artwork/visualizers, HUD metadata, and audio spectrum bars—must remain strictly inside the `1080x1920` platform safe box (or `x: 120..1800, y: 100..980` when targeting `16:9` widescreen):

| Boundary | Safe Pixel Coordinate | Reserved Platform Area |
| :--- | :--- | :--- |
| **Left margin** | `x >= 80` | `80px` edge crop safety |
| **Right margin** | `x <= 1000` | `80px` clearance for Reels/TikTok right-hand action icons |
| **Top margin** | `y >= 240` | `240px` clearance for status bar & Following/For You header |
| **Bottom margin** | `y <= 1560` | `360px` clearance for username, caption block, and audio marquee |
| **Usable stage** | **`[80..1000, 240..1560]`** | **`920 x 1320` safe viewport** |

- **Peak-frame audit:** Downbeat camera recoil and `isEmotionalPeak` scale boosts widen projected card or typography bounds. Always inspect a still at the highest-energy peak frame (`isPeak: true`) to confirm nothing crosses `x < 80`, `x > 1000`, `y < 240`, or `y > 1560`.

---

## 5. Smooth 3D Camera, Optical Polish & Typography Gate

- [ ] **Continuous 3D stage (recommended for custom scenes):** Multi-pane or kinetic lyric sequences use `src/shared/CameraRig3D.tsx` for critically-damped `spring()` tracking, cubic-bezier whip-pans without hard cuts, gentle beat recoil, and optional `<HtmlInCanvasMotionBlur>` (`@remotion/motion-blur`) during fast sweeps—zero CSS transitions or `@keyframes`.
- [ ] **Optical polish:** Subtle active-lyric bloom/glow and optical vignette enhance legibility without blowing out contrast or clipping outside safe bounds.
- [ ] **Flexible Typography Contract:** Prompt-specified `font:` roles (`display`, `lyric`, `mono`, `accentItalic`) load via `@remotion/google-fonts/<PascalCase>` or local `.ttf`/`.otf`/`.woff2` staged in `public/fonts/<slug>/` via `@remotion/fonts` (`src/shared/typography.ts` `loadLocalFontSpec()`).

---

## 6. Pre-Delivery Audio & Stream Verification Gate

- [ ] Project `compositions.tsx` (or `src/Root.tsx` for the built-in starter) sets `audioFile` (matching `public/audio/<slug>/segment.mp3` or `public/audio/segment.mp3`) and wires `audio-analysis.json` (`bpm`, `beats[]`, `frameEnergy[]`/`frameEnergy30fps[]`, `phrases[]`) through time-based `getFrameAudioState(frame, analysisData, fps)` / `buildCodeLines(analysisData, fps)`.
- [ ] `durationInFrames` matches `getTotalFramesForFps(audioAnalysis, fps)` (`60fps` default, or `30` / `120` fps when requested) so the final frame does not cut audio abruptly or trail silence.
- [ ] `npm run lint` (`eslint src && tsc`) passes with exit code `0`.
- [ ] Key stills inspected (`npx remotion still <CompositionId> outputs/...`) at intro, active lyric mid-reveal, and emotional peak.
- [ ] `ffprobe` confirms two streams:
  - Video: `h264`, `yuv420p`, exact target resolution (`1080x1920` default), `60/1` fps default (or `30/1` / `120/1` matching requested `--fps`).
  - Audio: `aac`, `48000` Hz, `2` channels, duration aligned within `<= 0.1s` of video stream.
- [ ] `ffmpeg -i outputs/music-video.mp4 -af volumedetect -f null -` (or `NUL` on Windows CMD) confirms non-silent audio (`max_volume > -12 dB`, `mean_volume` audible).
