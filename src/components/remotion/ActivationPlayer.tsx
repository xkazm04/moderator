"use client";

import { useState, useEffect } from "react";
import { Player } from "@remotion/player";
import { SessionActivationComposition, sessionActivationConfig } from "./SessionActivation";

interface ActivationPlayerProps {
  isPlaying: boolean;
  onComplete?: () => void;
}

export function ActivationPlayer({ isPlaying, onComplete }: ActivationPlayerProps) {
  const [showPlayer, setShowPlayer] = useState(false);

  useEffect(() => {
    if (isPlaying) {
      setShowPlayer(true);
      // Hide after animation completes
      const timer = setTimeout(() => {
        setShowPlayer(false);
        onComplete?.();
      }, (sessionActivationConfig.durationInFrames / sessionActivationConfig.fps) * 1000 + 200);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, onComplete]);

  if (!showPlayer) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="relative">
        <Player
          component={SessionActivationComposition}
          durationInFrames={sessionActivationConfig.durationInFrames}
          fps={sessionActivationConfig.fps}
          compositionWidth={sessionActivationConfig.width}
          compositionHeight={sessionActivationConfig.height}
          autoPlay
          loop={false}
          style={{
            width: 400,
            height: 300,
          }}
        />
      </div>
    </div>
  );
}
