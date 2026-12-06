# Third-Party Notices

This repository's original starter compositions, orchestrator skills (`app-ui-motion-generator`, `music-beat-video-generator`), scripts, and documentation are licensed under the MIT License (see [LICENSE](LICENSE)).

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

- **Remotion** (`remotion`, `@remotion/*`) — Remotion License (free for individuals and companies with up to 3 employees; company license required for larger organizations — https://www.remotion.dev/license).
- **React / React DOM**, **Three.js**, **React Three Fiber**, **Zod**, **TypeScript**, **ESLint**, **Prettier** — MIT / respective npm package licenses.
- **NumPy**, **SciPy**, **librosa**, **soundfile** — BSD / ISC respective Python package licenses.
- **FFmpeg / ffprobe** — LGPL / GPL depending on your local system build (https://ffmpeg.org/legal.html).
