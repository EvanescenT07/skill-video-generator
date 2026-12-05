# `public/audio/`

Remotion runtime staging folder for trimmed Goal 2 audio segments (`staticFile("audio/segment.mp3")` in `Goal2CodingLyrics`).

Audio binaries (`*.mp3`, `*.wav`, `*.m4a`, `*.ogg`) are listed in `.gitignore` so copyrighted or personal media files are never accidentally committed.

## Quick Usage

Trim a manually attached source track (for example from `references/<project>/...`) and generate `src/goal-2-music-video/data/audio-analysis.json`:

```bash
python scripts/analyze-audio.py \
  --input <ATTACH_SOURCE_AUDIO_PATH> \
  --start 01:15 \
  --end 01:45 \
  --out-audio public/audio/segment.mp3 \
  --out-json src/goal-2-music-video/data/audio-analysis.json \
  --lyrics lyrics.json
```

Then reference the trimmed segment in `Goal2CodingLyrics` props via Remotion's `staticFile()` path:

```json
{
  "audioFile": "audio/segment.mp3"
}
```

When `audioFile` is empty (`""`), `Goal2CodingLyrics` renders cleanly against the sample `audio-analysis.json` with no missing-asset error.
