# Third-Party Notices

This repository's original starter compositions, shared primitives (`src/shared/styles/`, `src/shared/safe-area.ts`, `src/shared/vo-timeline.ts`, `src/shared/CaptionsOverlay.tsx`), orchestrator & shared skills (`app-ui-motion-generator`, `music-beat-video-generator`, `remotion-style-system`, `remotion-voiceover`), scripts (`generate-vo.py`, `mix-audio.py`, `validate-captions.mjs`, `tts_providers/`), and documentation are 100% clean-room original implementations licensed under the MIT License (see [LICENSE](LICENSE)).

> **Clean-Room Compliance Note:** `src/shared/styles/` and `skill/shared-remotion/remotion-style-system/SKILL.md` are authored 100% clean-room under MIT with zero `CC BY-NC 4.0` prose, style definitions, or files copied from `lemomo-ai/lemo-opuscar`.

This repository also bundles or integrates third-party agent skills and open-source software, which remain governed by their respective licenses.

## Bundled Agent Skills

| Project | Repository / Source | Bundled Path | License / Terms |
| --- | --- | --- | --- |
| **Remotion Skills** | https://github.com/remotion-dev/remotion (`remotion-best-practices`, `remotion-captions`, `remotion-create`, `remotion-docs`, `remotion-elements`, `remotion-interactivity`, `remotion-license`, `remotion-maps`, `remotion-markup`, `remotion-multimedia`, `remotion-render`, `remotion-saas`, `remotion-studio`, `remotion-upgrade`) | `skill/shared-remotion/` | Remotion License (see https://www.remotion.dev/license and `skill/shared-remotion/remotion-license/SKILL.md`) |
| **LottieFiles/motion-design-skill** | https://github.com/LottieFiles/motion-design-skill (`motion-design`) | `skill/shared-remotion/motion-design/` | MIT License (declared in `skill/shared-remotion/motion-design/SKILL.md`; author: LottieFiles) |
| **iart-ai/explainer-video-skills** | https://github.com/iart-ai/explainer-video-skills (`explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`) | `skill/goal-1-app-ui-motion/` | Upstream repository license; review upstream repo before commercial redistribution |
| **bangtutorial/bang-motion** | https://github.com/bangtutorial/bang-motion (`bang-motion`) | `skill/goal-1-app-ui-motion/bang-motion/` | Upstream repository license; review upstream repo before commercial redistribution |

## External Runtime & Tooling Dependencies

Installed via `npm install` or `pip install -r scripts/requirements-audio.txt` (not vendored in Git):

- **Remotion** (`remotion`, `@remotion/*`, including `@remotion/captions`) — Remotion License (free for individuals and companies with up to 3 employees; company license required for larger organizations — https://www.remotion.dev/license).
- **React / React DOM**, **Three.js**, **React Three Fiber**, **Zod**, **TypeScript**, **ESLint**, **Prettier** — MIT / respective npm package licenses.
- **NumPy**, **SciPy**, **librosa**, **soundfile** — BSD / ISC respective Python package licenses.
- **kokoro-onnx** (`thewh1teagle/kokoro-onnx`, optional via `scripts/requirements-vo.txt`) — MIT License.
- **Kokoro-82M** (`hexgrad/Kokoro-82M` / `onnx-community/Kokoro-82M-v1.0-ONNX`, optional local model weights cached outside Git) — Apache-2.0 License. Runtime phonemization uses **eSpeak NG** (`espeak-ng` / `espeakng-loader`, **GPL-3.0-or-later**); local CLI video/audio renders are unaffected, though closed-source container/binary redistribution bundling `libespeak-ng` must respect GPL-3.0 terms. *(Security note: use ONLY official `hexgrad/Kokoro-82M` / `thewh1teagle/kokoro-onnx` / `onnx-community` sources — never `kokorottsai.com` or `kokorotts.net`.)*
- **edge-tts** (`rany2/edge-tts`, optional via `scripts/requirements-vo.txt`) — GPL-3.0 License; connects to an unofficial Microsoft Edge neural TTS online endpoint (no commercial SLA).
- **FFmpeg / ffprobe** — LGPL / GPL depending on your local system build (https://ffmpeg.org/legal.html).
