@echo off
setlocal enabledelayedexpansion

set "WITH_PYTHON=0"
set "WITH_VO=0"

:parse_args
if "%~1"=="" goto after_args
if /I "%~1"=="--with-python" (
    set "WITH_PYTHON=1"
    shift
    goto parse_args
)
if /I "%~1"=="--with-vo" (
    set "WITH_VO=1"
    shift
    goto parse_args
)
if /I "%~1"=="--help" goto show_help
if /I "%~1"=="-h" goto show_help
echo [setup] Unknown option: %~1
echo Run scripts\setup.cmd --help for usage.
exit /b 1

:show_help
echo Usage: scripts\setup.cmd [--with-python] [--with-vo]
echo.
echo   --with-python   Also install Python audio-analysis dependencies for Goal 2
echo   --with-vo       Also install optional Python voiceover/TTS dependencies
echo   -h, --help      Show this help message
exit /b 0

:after_args
cd /d "%~dp0.."
if errorlevel 1 (
    echo [setup] Failed to locate repository root.
    exit /b 1
)

echo [setup] Checking required tools...
where node >nul 2>&1
if errorlevel 1 (
    echo [setup] ERROR: node not found on PATH. Install Node.js ^>=20.19 from https://nodejs.org/
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do echo   node:   %%v

where npm >nul 2>&1
if errorlevel 1 (
    echo [setup] ERROR: npm not found on PATH. Reinstall Node.js from https://nodejs.org/
    exit /b 1
)
for /f "delims=" %%v in ('npm -v') do echo   npm:    %%v

where ffmpeg >nul 2>&1
if errorlevel 1 (
    echo   ffmpeg: MISSING ^(required for Goal 2 audio trimming and MP4 inspection^)
) else (
    for /f "tokens=1-3" %%a in ('ffmpeg -version ^| findstr /R "^ffmpeg version"') do echo   ffmpeg: %%a %%b %%c
)

where python >nul 2>&1
if errorlevel 1 (
    if "%WITH_PYTHON%"=="1" (
        echo [setup] ERROR: python not found on PATH, required when passing --with-python.
        exit /b 1
    )
    if "%WITH_VO%"=="1" (
        echo [setup] ERROR: python not found on PATH, required when passing --with-vo.
        exit /b 1
    )
    echo   python: MISSING ^(optional; only needed for Goal 2 scripts\analyze-audio.py and optional VO scripts^)
) else (
    for /f "delims=" %%v in ('python --version') do echo   python: %%v
)

echo.
echo [setup] Installing Node dependencies...
call npm install
if errorlevel 1 (
    echo [setup] ERROR: npm install failed.
    exit /b 1
)

echo.
echo [setup] Syncing skills into .agents\skills and .claude\skills...
node scripts\sync-skills.mjs
if errorlevel 1 (
    echo [setup] ERROR: skill sync failed.
    exit /b 1
)

node scripts\sync-skills.mjs --check
if errorlevel 1 (
    echo [setup] ERROR: skill sync verification failed.
    exit /b 1
)

if "%WITH_PYTHON%"=="1" (
    echo.
    echo [setup] Installing Python audio-analysis packages...
    python -m pip install -r scripts\requirements-audio.txt
    if errorlevel 1 (
        echo [setup] ERROR: pip install failed.
        exit /b 1
    )
)

if "%WITH_VO%"=="1" (
    echo.
    echo [setup] Installing optional Python voiceover/TTS packages...
    python -m pip install -r scripts\requirements-vo.txt
    if errorlevel 1 (
        echo [setup] ERROR: pip install for requirements-vo.txt failed.
        exit /b 1
    )
)

echo.
echo [setup] Ready. Next commands:
echo   npm run dev                - Launch Remotion Studio preview
echo   npm run compositions       - List registered compositions
echo   npm run lint               - Run ESLint + TypeScript check
echo   npm run render:goal1       - Render Goal 1 ^(9:16 App UI Reels^)
echo   npm run render:goal1:wide  - Render Goal 1 ^(16:9 App UI Wide^)
echo   npm run render:goal2       - Render Goal 2 ^(9:16 Beat-Synced Lyrics^)
exit /b 0
