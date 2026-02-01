"use client";

import { AbsoluteFill, interpolate, useCurrentFrame, spring, useVideoConfig, Sequence } from "remotion";

export function SessionActivationComposition() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  // Animation timing
  const hexagonScale = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });

  const textOpacity = interpolate(frame, [30, 45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const glowIntensity = interpolate(
    frame,
    [0, 20, 40, 60],
    [0, 0.8, 1, 0.6],
    { extrapolateRight: "clamp" }
  );

  const scanLineY = interpolate(frame, [0, 60], [-100, height + 100]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "transparent",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {/* Central hexagon burst */}
      <Sequence from={0} durationInFrames={60}>
        <div
          style={{
            position: "absolute",
            width: 200,
            height: 200,
            transform: `scale(${hexagonScale})`,
          }}
        >
          <svg viewBox="0 0 100 100" style={{ width: "100%", height: "100%" }}>
            <polygon
              points="50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5"
              fill="none"
              stroke={`rgba(232, 121, 249, ${glowIntensity})`}
              strokeWidth="2"
              style={{
                filter: `drop-shadow(0 0 ${20 * glowIntensity}px rgba(232, 121, 249, 0.8))`,
              }}
            />
            <polygon
              points="50,15 85,32.5 85,67.5 50,85 15,67.5 15,32.5"
              fill="none"
              stroke={`rgba(34, 211, 238, ${glowIntensity * 0.7})`}
              strokeWidth="1"
            />
          </svg>
        </div>
      </Sequence>

      {/* Scan line effect */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          height: 4,
          top: scanLineY,
          background: `linear-gradient(90deg, transparent, rgba(232, 121, 249, ${glowIntensity}), transparent)`,
          boxShadow: `0 0 20px rgba(232, 121, 249, ${glowIntensity * 0.5})`,
        }}
      />

      {/* Activation text */}
      <Sequence from={25} durationInFrames={35}>
        <div
          style={{
            position: "absolute",
            opacity: textOpacity,
            fontFamily: "monospace",
            fontSize: 24,
            letterSpacing: "0.2em",
            color: "#e879f9",
            textShadow: "0 0 20px rgba(232, 121, 249, 0.8)",
            marginTop: 140,
          }}
        >
          SESSION ACTIVE
        </div>
      </Sequence>
    </AbsoluteFill>
  );
}

// Configuration for the composition
export const sessionActivationConfig = {
  id: "SessionActivation",
  component: SessionActivationComposition,
  durationInFrames: 60,
  fps: 30,
  width: 400,
  height: 300,
};
