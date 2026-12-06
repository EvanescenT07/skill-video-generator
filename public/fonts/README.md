# `public/fonts/`

Gitignored Remotion runtime staging folder (`staticFile("fonts/<slug>/...")`) for custom local font files (`.ttf`, `.otf`, `.woff`, `.woff2`).

## Usage

1. Place project-specific font binaries inside a subfolder such as `public/fonts/<slug>/MyDisplay-Bold.woff2`.
2. Load them deterministically via `loadLocalFontSpec()` from `src/shared/typography.ts` (which wraps `@remotion/fonts` `loadFont()` + `staticFile()`), or use `@remotion/google-fonts/<PascalCase>` directly when using Google Fonts.
3. Keep `public/fonts/*/` and binary font files (`.ttf`, `.otf`, `.woff`, `.woff2`) untracked in Git; only this `README.md` is tracked.
