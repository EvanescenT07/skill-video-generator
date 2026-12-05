# `public/ui/`

Place App UI reference screenshots, brand marks, or muted screen-recording clips here for Goal 1 (`Goal1AppUiReels` and `Goal1AppUiWide`).

## Guidelines

- Prefer crisp PNG assets (`1080x1920` for mobile 9:16 or `1920x1080` for desktop 16:9).
- Reference files inside composition props relative to `public/`:
  ```json
  {
    "referenceImageFile": "ui/app-home.png"
  }
  ```
- Follow `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` and `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`: rebuild simplified animatable UI components in `src/goal-1-app-ui/` rather than panning or zooming a static screenshot. Raw screenshots belong only inside a framed device reveal.
