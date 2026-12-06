# Goal 1 UI Choreography & Anti-PPT Verification Checklist

Run every check below before declaring a Goal 1 App UI motion graphic ready for final MP4 export.

---

## 1. Anti-PPT & Remotion-Only Precedence Gate (`bang-motion` + `remotion-create`)

- [ ] **Strict Remotion-Only deliverable:** All output scenes live in deterministic Remotion React `.tsx` inside `src/projects/<slug>/` (`useCurrentFrame()`, `spring()`, `interpolate()`). Companion skills (`bang-motion`, `explainer-video`, `wrapped-video`, `diagram-animation`, `whiteboard-animation`, `isometric-animation`) guide choreography only—zero standalone `index.html`, zero GSAP, zero CSS `@keyframes`.
- [ ] **Rebuilt interactive UI, not screenshot slideshow:** Core product screens are reconstructed as crisp React/HTML/CSS/SVG components in `src/projects/<slug>/` (or `src/goal-1-app-ui/` when modifying starter). No full-bleed static screenshot is simply panned/zoomed (Ken Burns) across beats.
- [ ] **Raw capture constraint respected:** Any raw screenshot staged into `public/ui/*` from user-attached source paths appears strictly inside a framed device bezel/closing card, or raw footage plays via muted `<Video>` (`@remotion/media`) integrated into the stage.
- [ ] **Continuous world over fade deck:** Fewer than 3 hard fade-to-blank `<section>` switches; scene transitions happen through camera push/pull, spatial staging, or UI state morphing.
- [ ] **Two-tier copy cap:** Each beat displays at most one focal headline/metric and one concise label—never eyebrow + headline + body paragraph + feature badge stack.
- [ ] **Video-scale legibility:** At `1080px` composition width, primary headlines are `>= 72–84px` and key supporting text/UI labels are `>= 36–44px` (scaled proportionally for `1920x1080`). No microscopic 12px desktop UI chrome copied verbatim.
- [ ] **Brand-grounded styling:** Colors and font families come directly from the user's app reference rather than recycled template defaults.

---

## 2. Determinism & Remotion Engineering Hygiene

- [ ] **Pure frame math & flexible FPS (`30 | 60 | 120 fps`):** Every animation derives from `useCurrentFrame()` and `fps` from `useVideoConfig()` (`30fps` default, or `60`/`120fps` when requested, scaling timings via `sec * fps`). Zero CSS `transition`, zero CSS `@keyframes`, zero Tailwind `animate-*` utilities, zero wall-clock timers.
- [ ] **Clamped interpolations:** All `interpolate()` calls set `extrapolateLeft: "clamp"` and `extrapolateRight: "clamp"` unless unbounded motion is explicitly required.
- [ ] **Flexible Typography Contract:** Prompt-requested `font:` roles (`display`, `body`, `mono`, `italic`) load cleanly via `@remotion/google-fonts/<PascalCase>` or custom `.ttf`/`.otf`/`.woff2` staged into gitignored `public/fonts/<slug>/` via `@remotion/fonts` (`src/shared/typography.ts` `loadLocalFontSpec()`). Numeric counters use `fontVariantNumeric: "tabular-nums"` so widths never jitter mid-count.
- [ ] **Optional 3D stage & motion blur:** When using multi-pane whip-pans or 3D stage camera moves, `src/shared/CameraRig3D.tsx` (and optional `<HtmlInCanvasMotionBlur>` from `@remotion/motion-blur`) stays deterministic and within safe bounds.
- [ ] **Safe optional assets:** Optional `staticFile(referenceImageFile)` renders are guarded (`referenceImageFile.trim().length > 0`) so out-of-the-box compositions never trigger HTTP 404 errors.
- [ ] **Clean static checks:** `npm run lint` (`eslint src && tsc`) exits `0` with zero TypeScript or lint errors.

---

## 3. Camera Zoom-to-Click Choreography

| Phase | Timing Guidance (`30fps` / `60fps`) | Visual Requirement |
| :--- | :--- | :--- |
| **Establish** | `~1.2s` (`0–35f @30fps`, `0–70f @60fps`) | Clean wide shot of rebuilt UI card entering with spring momentum; focal element immediately obvious. |
| **Pointer Arrival** | `~1.7s` (`35–85f @30fps`, `70–170f @60fps`) | Vector cursor glides along an eased curve toward the target control while camera anticipates or begins subtle push-in. |
| **Click Impact** | `~0.5s` (`85–100f @30fps`, `170–200f @60fps`) | Button compresses for ~0.1s (3–6f), radial ripple expands from cursor tip, camera reaches tight zoom (`1.35x–1.75x`) centered on the interaction. |
| **State Payoff** | `~2.5s` (`100–175f @30fps`, `200–350f @60fps`) | UI reacts immediately (chart bars animate, KPI counters roll up, toast/status badge updates) while camera pulls smoothly back to medium/wide framing. |
| **Closing / Device Frame** | `~2.2s` (`175–240f @30fps`, `350–480f @60fps`) | Brand tagline, CTA, or optional framed `public/ui/` device showcase locks cleanly with zero abrupt cut on the final frame. |

- [ ] **Camera focal point verified:** During maximum zoom (`1.35x–1.75x`), the clicked control and resulting UI state change stay centered inside the safe area without clipping off-screen.
- [ ] **Readable pointer:** Cursor size and drop shadow remain unmistakable on a mobile phone screen (`>= 36–48px` visual height at `1080px` width).

---

## 4. Safe Area Bounds

| Composition | Resolution | Horizontal Safe Span | Vertical Safe Span | Reserved Platform Chrome |
| :--- | :--- | :--- | :--- | :--- |
| `Goal1AppUiReels` (9:16) | `1080 x 1920` | `x: 80 .. 1000` (`920px` wide) | `y: 240 .. 1560` (`1320px` tall) | Top `240px` (status/tabs), Bottom `360px` (captions/CTA), Sides `80px` (right action rail & edge crop) |
| `Goal1AppUiWide` (16:9) | `1920 x 1080` | `x: 120 .. 1800` (`1680px` wide) | `y: 100 .. 980` (`880px` tall) | Outer `120px` L/R and `100px` T/B title-safe margins |

---

## 5. Still Inspection & Final Export Verification

- [ ] **Still audit completed:** Inspected rendered PNGs at hook, click/zoom peak, state payoff, and closing frame (`npx remotion still <CompId> outputs/still-<beat>.png --frame=<N>`).
- [ ] **No visual artifacts:** Zero clipped typography, zero overlapping cards, zero missing font flashes, zero broken images.
- [ ] **H.264 compatibility:** Exported with `--codec=h264 --pixel-format=yuv420p` and verified via `ffprobe` (`h264`, `yuv420p`, exact target resolution and target frame rate `30/1` default or `60/1`/`120/1` if requested).
