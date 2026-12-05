# `public/audio/`

Place local source tracks or trimmed audio segments here for Goal 2 (`Goal2CodingLyrics`).

Audio binaries (`*.mp3`, `*.wav`, `*.m4a`, `*.ogg`) are listed in `.gitignore` so copyrighted or personal media files are never accidentally committed.

## Quick Usage

Trim a source track and generate `src/goal-2-music-video/data/audio-analysis.json`:

```bash
python scripts/analyze-audio.py \
  --input public/audio/source.mp3 \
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
