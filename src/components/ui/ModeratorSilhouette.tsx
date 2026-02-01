"use client";

import { useState, useEffect } from "react";

interface ModeratorSilhouetteProps {
  isProcessing?: boolean;
}

export function ModeratorSilhouette({ isProcessing = false }: ModeratorSilhouetteProps) {
  const [statusIndex, setStatusIndex] = useState(0);

  const statusMessages = [
    "ANALYZING CONTEXT",
    "NEUTRALITY ACTIVE",
    "MONITORING FLOW",
    "READY TO ASSIST",
  ];

  // Cycle through status messages
  useEffect(() => {
    const interval = setInterval(() => {
      setStatusIndex((i) => (i + 1) % statusMessages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [statusMessages.length]);

  return (
    <div className="relative flex flex-col items-center">
      {/* Holographic aura layers */}
      <div className="absolute -inset-8 opacity-0 dark:opacity-100 transition-opacity duration-500">
        <div className="absolute inset-0 bg-gradient-radial from-color-moderator/20 via-transparent to-transparent animate-soft-pulse" />
        <div
          className="absolute inset-4 bg-gradient-radial from-fuchsia-500/15 via-transparent to-transparent animate-soft-pulse"
          style={{ animationDelay: "0.5s" }}
        />
      </div>

      {/* Main container with hexagonal feel */}
      <div className="relative w-36 h-36">
        {/* Rotating outer ring */}
        <svg
          className="absolute inset-0 w-full h-full animate-slow-spin"
          viewBox="0 0 120 120"
          fill="none"
        >
          {/* Hexagonal frame */}
          <polygon
            points="60,5 105,30 105,90 60,115 15,90 15,30"
            stroke="currentColor"
            strokeWidth="1"
            fill="none"
            className="text-border-secondary dark:text-color-moderator/40 transition-colors duration-300"
          />
          {/* Dashed inner hex */}
          <polygon
            points="60,15 95,35 95,85 60,105 25,85 25,35"
            stroke="currentColor"
            strokeWidth="0.5"
            strokeDasharray="4 4"
            fill="none"
            className="text-border-secondary dark:text-color-moderator/30"
          />
        </svg>

        {/* Static core container */}
        <div className="absolute inset-4 rounded-full overflow-hidden">
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-500 to-purple-600 dark:from-fuchsia-600 dark:to-purple-800" />

          {/* Scan line overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/5 to-transparent opacity-0 dark:opacity-100 animate-scan-vertical" />

          {/* Core SVG */}
          <svg
            className="absolute inset-0 w-full h-full"
            viewBox="0 0 100 100"
            fill="none"
          >
            {/* Central eye - multi-layered */}
            <circle cx="50" cy="42" r="16" fill="white" fillOpacity="0.15" />
            <circle cx="50" cy="42" r="12" fill="white" fillOpacity="0.9" />
            <circle
              cx="50"
              cy="42"
              r="7"
              className={`transition-all duration-300 ${
                isProcessing
                  ? "fill-fuchsia-300 dark:fill-white"
                  : "fill-color-moderator dark:fill-fuchsia-400"
              }`}
            />
            <circle
              cx="50"
              cy="42"
              r="3"
              className={`fill-white ${isProcessing ? "animate-ping" : "animate-soft-pulse"}`}
            />

            {/* Neural network nodes */}
            <g className="text-white/40">
              {/* Left nodes */}
              <circle cx="25" cy="35" r="3" fill="currentColor" />
              <circle cx="18" cy="55" r="2" fill="currentColor" />
              <circle cx="28" cy="70" r="2.5" fill="currentColor" />

              {/* Right nodes */}
              <circle cx="75" cy="35" r="3" fill="currentColor" />
              <circle cx="82" cy="55" r="2" fill="currentColor" />
              <circle cx="72" cy="70" r="2.5" fill="currentColor" />

              {/* Bottom nodes */}
              <circle cx="50" cy="85" r="3" fill="currentColor" />
              <circle cx="38" cy="78" r="2" fill="currentColor" />
              <circle cx="62" cy="78" r="2" fill="currentColor" />
            </g>

            {/* Neural connections */}
            <g
              className={`text-white/30 transition-opacity duration-300 ${
                isProcessing ? "opacity-100" : "opacity-50"
              }`}
            >
              {/* Left side */}
              <path d="M25 35 L38 42" stroke="currentColor" strokeWidth="1" className="animate-neural-pulse" />
              <path d="M18 55 L28 70" stroke="currentColor" strokeWidth="0.5" />
              <path d="M25 35 L18 55" stroke="currentColor" strokeWidth="0.5" />

              {/* Right side */}
              <path d="M75 35 L62 42" stroke="currentColor" strokeWidth="1" className="animate-neural-pulse" style={{ animationDelay: "0.2s" }} />
              <path d="M82 55 L72 70" stroke="currentColor" strokeWidth="0.5" />
              <path d="M75 35 L82 55" stroke="currentColor" strokeWidth="0.5" />

              {/* Bottom connections */}
              <path d="M50 54 L50 85" stroke="currentColor" strokeWidth="1" />
              <path d="M38 78 L50 85 L62 78" stroke="currentColor" strokeWidth="0.5" fill="none" />
              <path d="M28 70 L38 78" stroke="currentColor" strokeWidth="0.5" />
              <path d="M72 70 L62 78" stroke="currentColor" strokeWidth="0.5" />
            </g>

            {/* Geometric body */}
            <path
              d="M50 58 L30 88 L70 88 Z"
              fill="white"
              fillOpacity="0.7"
            />
          </svg>
        </div>

        {/* Outer glow ring */}
        <div
          className="absolute inset-0 rounded-full border-2 border-white/10 dark:border-color-moderator/30 animate-ping opacity-0 dark:opacity-100"
          style={{ animationDuration: "4s" }}
        />
      </div>

      {/* Status message */}
      <div className="mt-4 h-5 overflow-hidden">
        <p
          key={statusIndex}
          className="text-xs font-tech tracking-widest text-text-muted dark:text-color-moderator/60 animate-fade-in text-center"
        >
          {statusMessages[statusIndex]}
        </p>
      </div>
    </div>
  );
}
