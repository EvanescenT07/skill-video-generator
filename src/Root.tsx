import React from "react";
import { Composition } from "remotion";
import { AppUiShowcase } from "./goal-1-app-ui/AppUiShowcase";
import { AppUiShowcaseSchema } from "./goal-1-app-ui/schema";
import { CodingLyricsReels } from "./goal-2-music-video/CodingLyricsReels";
import { CodingLyricsSchema } from "./goal-2-music-video/types/coding-lyrics";
import { audioAnalysis } from "./goal-2-music-video/utils/audio-math";

type LocalCompositionsModule = {
  readonly ProjectCompositions?: React.FC;
  readonly default?: React.FC;
};

type LocalProjectEntry = {
  readonly id: string;
  readonly Component: React.FC;
};

const loadLocalProjectCompositions = (): readonly LocalProjectEntry[] => {
  if (typeof import.meta.webpackContext !== "function") {
    return [];
  }
  const context = import.meta.webpackContext("./projects", {
    recursive: true,
    regExp: /^\.\/[^/]+\/compositions\.tsx$/,
  });
  return context
    .keys()
    .sort()
    .flatMap((moduleKey) => {
      const loaded = context<LocalCompositionsModule>(moduleKey);
      const Component = loaded.ProjectCompositions ?? loaded.default;
      return typeof Component === "function"
        ? [{ id: moduleKey, Component }]
        : [];
    });
};

const LOCAL_PROJECT_COMPOSITIONS = loadLocalProjectCompositions();

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Goal1AppUiReels"
        component={AppUiShowcase}
        durationInFrames={240}
        fps={30}
        width={1080}
        height={1920}
        schema={AppUiShowcaseSchema}
        defaultProps={{
          appName: "FlowPulse AI",
          tagline: "Ship launch-ready UI showcases straight from code",
          ctaText: "Deploy Preview",
          accentColor: "#38bdf8",
          secondaryColor: "#8b5cf6",
          stats: [
            { label: "Conversion Lift", value: 42, suffix: "%" },
            { label: "Render Speed", value: 60, suffix: "fps" },
            { label: "Active Teams", value: 1280, suffix: "+" },
          ],
          referenceImageFile: "",
        }}
      />

      <Composition
        id="Goal1AppUiWide"
        component={AppUiShowcase}
        durationInFrames={240}
        fps={30}
        width={1920}
        height={1080}
        schema={AppUiShowcaseSchema}
        defaultProps={{
          appName: "FlowPulse AI",
          tagline: "Ship launch-ready UI showcases straight from code",
          ctaText: "Deploy Preview",
          accentColor: "#38bdf8",
          secondaryColor: "#8b5cf6",
          stats: [
            { label: "Conversion Lift", value: 42, suffix: "%" },
            { label: "Render Speed", value: 60, suffix: "fps" },
            { label: "Active Teams", value: 1280, suffix: "+" },
          ],
          referenceImageFile: "",
        }}
      />

      <Composition
        id="Goal2CodingLyrics"
        component={CodingLyricsReels}
        durationInFrames={audioAnalysis.totalFrames30}
        fps={30}
        width={1080}
        height={1920}
        schema={CodingLyricsSchema}
        defaultProps={{
          trackTitle: "BUILD IN THE DARK",
          fileName: "sync-track.ts",
          bpm: audioAnalysis.bpm,
          accentPrimary: "#ec4899",
          accentSecondary: "#8b5cf6",
          accentCyan: "#22d3ee",
          peakCrimson: "#ff2e63",
          cameraIntensity: 1.0,
          glowIntensity: 1.15,
          audioFile: "",
        }}
      />

      {LOCAL_PROJECT_COMPOSITIONS.map(({ id, Component }) => (
        <Component key={id} />
      ))}
    </>
  );
};
