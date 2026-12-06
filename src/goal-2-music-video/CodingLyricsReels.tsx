import React from "react";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { EditorStage3D } from "./components/EditorStage3D";
import { HudAndSpectrum } from "./components/HudAndSpectrum";
import { StudioBackdrop } from "./components/StudioBackdrop";
import {
  buildCodeLines,
  CODE_LINES,
  getActiveLineIndex,
  type CodeLineSpec,
} from "./data/lyric-code-script";
import type {
  AudioAnalysisData,
  CodingLyricsProps,
} from "./types/coding-lyrics";
import { audioAnalysis, getFrameAudioState } from "./utils/audio-math";

export type CodingLyricsReelsProps = CodingLyricsProps & {
  readonly analysisData?: AudioAnalysisData;
  readonly codeLines?: readonly CodeLineSpec[];
};

const { fontFamily: monoFont } = loadJetBrainsMono("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const { fontFamily: sansFont } = loadSpaceGrotesk("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin"],
});

export const CodingLyricsReels: React.FC<CodingLyricsReelsProps> = ({
  trackTitle,
  fileName,
  bpm,
  accentPrimary,
  accentSecondary,
  accentCyan,
  peakCrimson,
  cameraIntensity,
  glowIntensity,
  audioFile,
  analysisData,
  codeLines,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const activeAnalysis = analysisData ?? audioAnalysis;
  const activeLines = React.useMemo(
    () =>
      codeLines ??
      (fps === 30 && !analysisData
        ? CODE_LINES
        : buildCodeLines(activeAnalysis, fps)),
    [activeAnalysis, analysisData, codeLines, fps],
  );
  const audioState = getFrameAudioState(frame, activeAnalysis, fps);
  const activeIndex = getActiveLineIndex(frame, activeLines);
  const isPeakLine = activeLines[activeIndex]?.isEmotionalPeak ?? false;
  const fadeOutStart = Math.max(5, durationInFrames - fps);
  const fadeOutEnd = Math.max(6, durationInFrames);
  const fadeInEnd = Math.min(
    fadeOutStart - 1,
    Math.max(2, Math.round((4 / 30) * fps)),
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#04050a" }}>
      {audioFile.trim().length > 0 ? (
        <Audio
          src={staticFile(audioFile)}
          volume={(f) =>
            interpolate(
              f,
              [0, fadeInEnd, fadeOutStart, fadeOutEnd],
              [0, 1, 1, 0.85],
              {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              },
            )
          }
        />
      ) : null}

      <StudioBackdrop
        frame={frame}
        fps={fps}
        audioState={audioState}
        accentPrimary={accentPrimary}
        accentSecondary={accentSecondary}
        accentCyan={accentCyan}
        peakCrimson={peakCrimson}
        glowIntensity={glowIntensity}
        isPeakLine={isPeakLine}
      />

      {/* Safe 9:16 Content Frame (avoids Reels/TikTok top/bottom/right overlays) */}
      <div
        style={{
          position: "absolute",
          top: 240,
          left: 80,
          width: 920,
          height: 1320,
        }}
      >
        <HudAndSpectrum
          frame={frame}
          fps={fps}
          durationInFrames={durationInFrames}
          trackTitle={trackTitle}
          audioState={audioState}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          accentCyan={accentCyan}
          peakCrimson={peakCrimson}
          glowIntensity={glowIntensity}
          monoFont={monoFont}
          sansFont={sansFont}
          analysisData={activeAnalysis}
          codeLines={activeLines}
        />

        <EditorStage3D
          frame={frame}
          fps={fps}
          fileName={fileName}
          bpm={bpm}
          audioState={audioState}
          accentPrimary={accentPrimary}
          accentSecondary={accentSecondary}
          accentCyan={accentCyan}
          peakCrimson={peakCrimson}
          cameraIntensity={cameraIntensity}
          glowIntensity={glowIntensity}
          monoFont={monoFont}
          sansFont={sansFont}
          codeLines={activeLines}
        />
      </div>
    </AbsoluteFill>
  );
};
