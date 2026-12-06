import type React from "react";
import { loadFont, type FontFormat, type LoadFontOptions } from "@remotion/fonts";
import { staticFile } from "remotion";

export type TypographyRoleName =
  | "display"
  | "lyric"
  | "mono"
  | "accentItalic";

export type TypographyRoles = {
  readonly display: string;
  readonly lyric: string;
  readonly mono: string;
  readonly accentItalic: string;
};

export type LocalFontSpec = {
  readonly kind: "local";
  readonly family: string;
  /** Path relative to `public/`, e.g. `"fonts/my-project/Display-Bold.woff2"`. */
  readonly file: string;
  readonly weight?: string;
  readonly style?: "normal" | "italic" | "oblique";
  readonly format?: FontFormat;
  readonly fallback?: string;
  readonly display?: LoadFontOptions["display"];
};

export type FamilyFontSpec = {
  readonly kind: "family";
  readonly family: string;
  readonly fallback?: string;
};

export type FontSpec = LocalFontSpec | FamilyFontSpec;

export type LocalFontInput = Omit<LocalFontSpec, "kind">;

export type LoadedFontResult = {
  readonly fontFamily: string;
  readonly waitUntilDone: () => Promise<void>;
};

export const TABULAR_NUMS_STYLE: React.CSSProperties = {
  fontVariantNumeric: "tabular-nums",
};

const formatFontFamily = (family: string, fallback?: string): string => {
  const quoted = family.includes(" ") ? `"${family}"` : family;
  return fallback ? `${quoted}, ${fallback}` : quoted;
};

/**
 * Load a local font staged in `public/fonts/<slug>/...` via `@remotion/fonts` and `staticFile()`.
 * Internally triggers Remotion `delayRender` / `continueRender` via `loadFont()`.
 */
export const loadLocalFontSpec = (spec: LocalFontInput): LoadedFontResult => {
  const normalizedPath = spec.file.replace(/^\/+/, "");
  const loadPromise = loadFont({
    family: spec.family,
    url: staticFile(normalizedPath),
    weight: spec.weight,
    style: spec.style,
    format: spec.format,
    display: spec.display,
  });

  return {
    fontFamily: formatFontFamily(spec.family, spec.fallback),
    waitUntilDone: () => loadPromise,
  };
};

export const resolveFontSpec = (spec: FontSpec): string => {
  if (spec.kind === "local") {
    return loadLocalFontSpec(spec).fontFamily;
  }
  return formatFontFamily(spec.family, spec.fallback);
};
