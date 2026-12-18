---
name: remotion-voiceover
description: Pluggable TTS voiceover synthesis, Remotion @remotion/captions word-level timing, procedural SFX/BGM ducking mix, and Windows CMD loudness checks for deterministic Remotion videos.
version: 1.0.0
---

# Remotion Voiceover, Captions & Audio Mix (`remotion-voiceover`)

Use this skill whenever a Goal 1 App UI reel/explainer (or an optional spoken intro/outro tag in Goal 2) needs **voiceover narration**, **word-level synchronized captions**, **UI foley SFX**, and a **ducked background music mix** rendered deterministically inside Remotion React `.tsx`.

> **Remotion-Only Precedence:** Voiceover timing and captions must drive deterministic Remotion `<Audio src={staticFile(...)} />`, `src/shared/CaptionsOverlay.tsx`, and `src/shared/vo-timeline.ts` (`useCurrentFrame()`, `useVideoConfig().fps`, `spring()`, `interpolate()`) inside gitignored `src/projects/<slug>/`. Never output standalone HTML/Web Audio timelines or CSS `@keyframes`.
>
> **Goal 2 Scope Note (Speech-Only):** `kokoro`, `edge`, and `elevenlabs` synthesize **spoken narration only** — NEVER singing vocals. For Goal 2 music videos (`/music-vid-lyrics`), `scripts/analyze-audio.py` remains the beat/vocal analysis engine; use `remotion-voiceover` in Goal 2 strictly if the user requests a spoken intro/outro tag or narrated voiceover bumper.

---

## Security Warning: Fake Kokoro Websites

> [!CAUTION]
> **NEVER visit, download from, pay, or send scripts/keys to `kokorottsai.com` or `kokorotts.net`.**
> The official `hexgrad/Kokoro-82M` Hugging Face model card explicitly flags `kokorottsai.com` and `kokorotts.net` as **likely scam lookalike sites** that are completely unaffiliated with the model author.

Use **ONLY** these verified official upstream sources:

- Official model card & weights: `https://huggingface.co/hexgrad/Kokoro-82M`
- Official PyTorch/JS repository: `https://github.com/hexgrad/kokoro`
- Official ONNX Python wrapper (`kokoro-onnx`): `https://github.com/thewh1teagle/kokoro-onnx`
- Official ONNX weights: `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX`

---

## Pluggable TTS Provider Matrix (Local vs Online)

Choose the provider (`--provider <id>`) based on **language**, **offline privacy**, and **SLA requirements**:

| Provider ID | Library / Runtime | Execution Mode | Languages & Indonesian (`id`) | Word Timestamps | Windows Setup & Caveats |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`kokoro`** (default) | `kokoro-onnx` (`Kokoro-82M`) | **100% local offline** after one-time ~88–114 MB weight cache (`%USERPROFILE%\.cache\kokoro` / `KOKORO_CACHE_DIR`) | English (`en-us` `a`, `en-gb` `b`) + ES/FR/HI/IT/JA/PT/ZH. **NO Indonesian (`id`) support.** | `phoneme_grouped` via `create_timed()` or `proportional_fallback` | Use **CPU** (`CPUExecutionProvider`) or CUDA only — **NEVER DirectML (`DmlExecutionProvider` / `dml`)** on Windows due to a known `ConvTranspose` crash. |
| **`edge`** | `edge-tts` (`boundary="WordBoundary"`) | **Free online** (Microsoft Edge neural TTS) | Multilingual including **Indonesian (`id-ID-ArdiNeural`, `id-ID-GadisNeural`)** and English | `native_word` (`WordBoundary` 100ns ticks, silence-trimmed) | Requires internet; unofficial/non-SLA endpoint (token rotation can occasionally 403). |
| **`elevenlabs`** | ElevenLabs REST API (`/with-timestamps`) | **Cloud API (commercial SLA)** via `ELEVENLABS_API_KEY` | Multilingual including **Indonesian (`id`)** & English | `char_alignment` mapped to `WordTiming` | Zero local model setup; requires `ELEVENLABS_API_KEY` env var. |

### Language Routing Rule

- **English (`en-us`, `en-gb`) local offline:** `--provider kokoro --lang en-us --voice af_heart`
- **Indonesian (`id`, `id-id`) free online:** `--provider edge --lang id-id --voice id-ID-ArdiNeural` (or `id-ID-GadisNeural`)
- **Indonesian or English commercial SLA:** `--provider elevenlabs --lang id-id` (with `ELEVENLABS_API_KEY` set)
- Passing `--lang id` or `--lang id-id` to `--provider kokoro` intentionally fails fast (`ProviderConfigError`) so agents never silently synthesize garbled Indonesian phonetics.

---

## End-to-End Pipeline

### Step 1: Optional Python VO Dependency Setup

If `kokoro-onnx` or `edge-tts` is not yet installed in the active Python environment:

```cmd
pip install -r scripts/requirements-vo.txt
```

Or via repo setup script:

```cmd
scripts\setup.cmd --with-vo
```

*(On macOS/Linux: `./scripts/setup.sh --with-vo`.)*

Check registered providers anytime:

```cmd
python scripts\generate-vo.py --list-providers
```

### Step 2: Author Beat Script JSON (`scripts/local/` or gitignored project dir)

Write a beat script JSON (either a JSON array or `{"beats": [...]}`):

```json
{
  "beats": [
    {
      "id": "hook",
      "label": "Hook",
      "text": "Ship interactive product demos directly from your UI.",
      "pause_after_sec": 0.35,
      "primary_sfx": "whoosh",
      "secondary_sfx": "tap",
      "action_ratio": 0.25,
      "secondary_ratio": 0.78
    },
    {
      "id": "payoff",
      "label": "Payoff",
      "text": "Every metric locks to crisp voiceover and word-synced captions.",
      "pause_after_sec": 0.4,
      "primary_sfx": "click",
      "secondary_sfx": "chime",
      "action_ratio": 0.30,
      "secondary_ratio": 0.80
    }
  ]
}
```

Supported foley SFX cues: `whoosh`, `tap`, `click`, `chime`, `thump`, `riser`.

### Step 3: Synthesize Voiceover, Captions & Timeline (`scripts/generate-vo.py`)

```cmd
python scripts\generate-vo.py --script scripts\local\<slug>-beats.json --slug <slug> --provider kokoro --lang en-us --fps 30
```

Outputs (all gitignored):

- `public/audio/<slug>/vo.mp3` — 48 kHz stereo `192k` MP3.
- `src/projects/<slug>/vo-captions.json` — `@remotion/captions` `Caption[]` array (`text`, `startMs`, `endMs`, `timestampMs`, `confidence`, `pageBreakAfter`), respecting the strict **leading-space rule** (`i === 0` has no leading space; every subsequent word begins with a single leading space so `createTikTokStyleCaptions()` groups pages cleanly).
- `src/projects/<slug>/vo-timeline.json` — Typed `VoTimeline` (`durationSec`, `totalFrames30`, `totalFrames60`, `totalFrames120`, `cacheHash`, `audioFile`, `beats[]` with `startSec`, `endSec`, `actionSec`, `secondarySec`, `primarySfx`, `secondarySfx`).

Useful flags:

- `--dry-run` — Generates deterministic placeholder speech-timed audio + proportional word timings offline (ideal for pipeline smoke checks without downloaded Kokoro ONNX weights or network).
- `--force` — Bypasses the SHA-256 `cacheHash` check and re-synthesizes even if inputs match existing outputs.
- `--kokoro-model <path>` / `--kokoro-voices <path>` — Override default `%USERPROFILE%\.cache\kokoro` (or `KOKORO_CACHE_DIR`) model paths.

### Step 4: Validate Caption Readability & Bounds (`scripts/validate-captions.mjs`)

Run the zero-dependency QA check before wiring or rendering:

```cmd
node scripts/validate-captions.mjs --captions src\projects\<slug>\vo-captions.json --timeline src\projects\<slug>\vo-timeline.json --aspect 9:16
```

Verifies:

- `@remotion/captions` schema and monotonic non-decreasing timestamps (`endMs >= startMs + 40`).
- Leading-space contract on tokens (`i > 0`).
- Grouped page readability (`--max-cps 22`, `--min-hold-ms 900`, `--max-chars-per-page 46`) sized for target aspect safe area (`9:16`, `16:9`, or `1:1`).
- Timeline duration alignment when `--timeline` is supplied.

### Step 5: Mix VO + Foley SFX + Ducked BGM (`scripts/mix-audio.py`)

Layer procedural UI/motion foley cues from `vo-timeline.json` and either a user-attached `--bgm <path>` or a deterministic synthesized bed (`--synth-bed-bpm <float>`):

```cmd
python scripts\mix-audio.py --vo public\audio\<slug>\vo.mp3 --timeline src\projects\<slug>\vo-timeline.json --synth-bed-bpm 112 --duck-db -8.0 --bgm-gain-db -12.0 --sfx-gain-db -4.0 --target-lufs -14.0 --out public\audio\<slug>\master.mp3
```

Features:

- Pure Python (`numpy`, `scipy`, `soundfile`) + `ffmpeg` two-pass `loudnorm` (`-14 LUFS`, `-1.5 dBTP`).
- Deterministic RMS sidechain ducking (`attack_ms=30`, `release_ms=280`) whenever narration is active.
- Outputs 48 kHz stereo `192k` MP3 at `public/audio/<slug>/master.mp3`.

### Step 6: Wire into Remotion (`src/shared/vo-timeline.ts` + `src/shared/CaptionsOverlay.tsx`)

Inside `src/projects/<slug>/compositions.tsx` and scenes:

1. Compute composition duration deterministically with `getVoTotalFrames(voTimeline, fps)` from `src/shared/vo-timeline.ts` (use `getActiveVoBeat(frame, voTimeline, fps)` and `getBeatLocalProgress(frame, beat, fps)` to sync scene beats and UI transitions to speech).
2. Play the mixed master track via `<Audio src={staticFile("audio/<slug>/master.mp3")} />` (`@remotion/media` or `remotion`).
3. Render `<CaptionsOverlay captions={voCaptions} preset={stylePreset} placement="bottom" />` from `src/shared/CaptionsOverlay.tsx`, which wraps `createTikTokStyleCaptions()` and clamps caption layout strictly inside `getSafeAreaForDimensions(width, height)`.

### Step 7: Mandatory Post-Render Audio Verification (Windows CMD)

After exporting `outputs/<slug>.mp4` with `--codec=h264 --pixel-format=yuv420p`, verify both container streams and audible loudness:

```cmd
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration -of default=noprint_wrappers=1 outputs\<slug>.mp4
ffmpeg -i outputs\<slug>.mp4 -af volumedetect -f null NUL
```

*(On macOS/Linux, replace `NUL` with `-`.)*

Confirm:

- Audio stream: `aac`, `48000` Hz, `2` channels, duration within `<= 0.1s` of video.
- Audible mix: `max_volume > -12 dB` (never silent `-91 dB` and never clipping above `0 dB`).
