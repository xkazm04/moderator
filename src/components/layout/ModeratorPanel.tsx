"use client";

import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";

interface ModeratorPanelProps {
  isProcessing?: boolean;
}

export function ModeratorPanel({ isProcessing = false }: ModeratorPanelProps) {
  return (
    <div className="flex flex-col items-center justify-center px-8 py-4 min-w-[200px] h-[calc(100vh-140px)] relative">
      {/* Vertical neon lines on sides - visible in dark mode */}
      <div className="absolute left-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />
      <div className="absolute right-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />

      <ModeratorSilhouette isProcessing={isProcessing} />

      <div className="mt-4 text-center">
        <p className="text-sm text-text-secondary font-tech tracking-wide panel-header-glow panel-header-moderator inline-block px-2">
          AI MODERATOR
        </p>
      </div>
    </div>
  );
}
