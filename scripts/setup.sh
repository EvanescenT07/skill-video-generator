#!/usr/bin/env bash
set -euo pipefail

WITH_PYTHON=0
WITH_VO=0

for arg in "$@"; do
  case "$arg" in
    --with-python)
      WITH_PYTHON=1
      ;;
    --with-vo)
      WITH_VO=1
      ;;
    -h|--help)
      cat <<'EOF'
Usage: scripts/setup.sh [--with-python] [--with-vo]

  --with-python   Also install Python audio-analysis dependencies for Goal 2
  --with-vo       Also install optional Python voiceover/TTS dependencies
  -h, --help      Show this help message
EOF
      exit 0
      ;;
    *)
      echo "[setup] Unknown option: $arg" >&2
      echo "Run scripts/setup.sh --help for usage." >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_ROOT}"

echo "[setup] Checking required tools..."

if ! command -v node >/dev/null 2>&1; then
  echo "[setup] ERROR: node not found on PATH. Install Node.js >=20.19 from https://nodejs.org/" >&2
  exit 1
fi
echo "  node:   $(node -v)"

if ! command -v npm >/dev/null 2>&1; then
  echo "[setup] ERROR: npm not found on PATH." >&2
  exit 1
fi
echo "  npm:    $(npm -v)"

if command -v ffmpeg >/dev/null 2>&1; then
  echo "  ffmpeg: $(ffmpeg -version | head -n 1)"
else
  echo "  ffmpeg: MISSING (required for Goal 2 audio trimming and MP4 inspection)"
fi

PYTHON_BIN=""
if command -v python3 >/dev/null 2>&1; then
  PYTHON_BIN="python3"
elif command -v python >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

if [[ -n "${PYTHON_BIN}" ]]; then
  echo "  python: $(${PYTHON_BIN} --version)"
elif [[ "${WITH_PYTHON}" -eq 1 || "${WITH_VO}" -eq 1 ]]; then
  echo "[setup] ERROR: python3/python not found on PATH, required when passing --with-python or --with-vo." >&2
  exit 1
else
  echo "  python: MISSING (optional; only needed for Goal 2 scripts/analyze-audio.py and optional VO scripts)"
fi

echo ""
echo "[setup] Installing Node dependencies..."
npm install

echo ""
echo "[setup] Syncing skills into .agents/skills and .claude/skills..."
node scripts/sync-skills.mjs
node scripts/sync-skills.mjs --check

if [[ "${WITH_PYTHON}" -eq 1 ]]; then
  echo ""
  echo "[setup] Installing Python audio-analysis packages..."
  "${PYTHON_BIN}" -m pip install -r scripts/requirements-audio.txt
fi

if [[ "${WITH_VO}" -eq 1 ]]; then
  echo ""
  echo "[setup] Installing optional Python voiceover/TTS packages..."
  "${PYTHON_BIN}" -m pip install -r scripts/requirements-vo.txt
fi

cat <<'EOF'

[setup] Ready. Next commands:
  npm run dev                - Launch Remotion Studio preview
  npm run compositions       - List registered compositions
  npm run lint               - Run ESLint + TypeScript check
  npm run render:goal1       - Render Goal 1 (9:16 App UI Reels)
  npm run render:goal1:wide  - Render Goal 1 (16:9 App UI Wide)
  npm run render:goal2       - Render Goal 2 (9:16 Beat-Synced Lyrics)
EOF
