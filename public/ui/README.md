# `public/ui/`

Remotion runtime staging folder (`staticFile("ui/...")`) for Goal 1 (`Goal1AppUiReels` and `Goal1AppUiWide`).

Keep raw project source materials in your own local source folder (e.g., `references/<project>/...`) and attach that path manually in your prompt; the agent selectively copies only runtime visual media (framed device captures, brand marks, muted screen-recording clips) here.

## Guidelines

- Prefer crisp PNG assets (`1080x1920` for mobile 9:16 or `1920x1080` for desktop 16:9).
- Reference staged files inside composition props relative to `public/`:
  ```json
  {
    "referenceImageFile": "ui/app-home.png"
  }
  ```
- Follow `skill/goal-1-app-ui-motion/app-ui-motion-generator/SKILL.md` and `skill/goal-1-app-ui-motion/bang-motion/SKILL.md`: rebuild simplified animatable UI components in `src/goal-1-app-ui/` rather than panning or zooming a static screenshot. Raw screenshots belong only inside a framed device reveal.
