"use client";

import { motion } from "framer-motion";

interface SpectatorBadgeProps {
  viewerCount?: number;
}

export function SpectatorBadge({ viewerCount }: SpectatorBadgeProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3 px-4 py-2 rounded-lg bg-surface-secondary/80 dark:bg-surface-tertiary/80 backdrop-blur-sm border border-border-primary dark:border-color-moderator/20"
    >
      {/* Eye icon */}
      <div className="relative">
        <svg
          className="w-5 h-5 text-text-secondary dark:text-color-moderator"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
        {/* Animated scan line */}
        <div className="absolute inset-0 overflow-hidden rounded">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-color-moderator/30 to-transparent animate-scan-vertical opacity-0 dark:opacity-100" />
        </div>
      </div>

      {/* Label */}
      <div className="flex flex-col">
        <span className="text-xs font-tech tracking-widest text-text-muted dark:text-color-moderator/80">
          OBSERVING
        </span>
        {viewerCount !== undefined && (
          <span className="text-xs text-text-tertiary font-mono">
            {viewerCount} viewer{viewerCount !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Pulse indicator */}
      <div className="relative w-2 h-2">
        <div className="absolute inset-0 rounded-full bg-color-moderator/50 animate-ping" />
        <div className="absolute inset-0 rounded-full bg-color-moderator" />
      </div>
    </motion.div>
  );
}
