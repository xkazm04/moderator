"use client";

import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";
import type { SimulationPhase } from "@/hooks/useSimulation";

interface ControlPanelProps {
  phase: SimulationPhase;
  turnCount: number;
  isLoading: boolean;
  onStart: () => void;
  onContinue: () => void;
  onStop: () => void;
  onDownloadJSON: () => void;
  onDownloadMarkdown: () => void;
  onReset: () => void;
}

export function ControlPanel({
  phase,
  turnCount,
  isLoading,
  onStart,
  onContinue,
  onStop,
  onDownloadJSON,
  onDownloadMarkdown,
  onReset,
}: ControlPanelProps) {
  const isProcessing = phase === "running";

  return (
    <div className="flex flex-col items-center justify-between px-8 py-4 min-w-[200px] h-[calc(100vh-180px)] relative">
      {/* Vertical neon lines on sides - visible in dark mode (matching ModeratorPanel) */}
      <div className="absolute left-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />
      <div className="absolute right-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />

      {/* Top section - Label */}
      <div className="text-center">
        <p className="text-sm text-text-secondary font-tech tracking-wide panel-header-glow panel-header-moderator inline-block px-2">
          AI MODERATOR
        </p>
        {turnCount > 0 && (
          <p className="text-xs text-text-muted mt-1">
            {turnCount} turn{turnCount !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* Center - Moderator Silhouette */}
      <div className="flex-1 flex items-center justify-center">
        <ModeratorSilhouette isProcessing={isProcessing} />
      </div>

      {/* Bottom section - Control Buttons */}
      <div className="w-full space-y-2">
        {/* Status text */}
        <p className="text-xs text-text-muted text-center font-tech tracking-wide mb-3">
          {phase === "idle" && "READY TO CONFIGURE"}
          {phase === "paused" && turnCount === 0 && "READY TO START"}
          {phase === "paused" && turnCount > 0 && "PAUSED"}
          {phase === "running" && "MONITORING DIALOGUE"}
          {phase === "completed" && "SESSION COMPLETE"}
        </p>

        {/* Start button - first time */}
        {phase === "paused" && turnCount === 0 && (
          <button
            onClick={onStart}
            disabled={isLoading}
            className="w-full px-4 py-2.5 bg-color-moderator/20 text-color-moderator border border-color-moderator/40 rounded-lg
                       font-tech text-xs tracking-wider uppercase
                       hover:bg-color-moderator/30 hover:border-color-moderator/60
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-all duration-200 btn-interactive
                       shadow-sm hover:shadow-color-moderator/20"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-3 h-3 border-2 border-color-moderator/30 border-t-color-moderator rounded-full animate-smooth-spin" />
                Initializing...
              </span>
            ) : (
              "Start Simulation"
            )}
          </button>
        )}

        {/* Continue button - subsequent bursts */}
        {phase === "paused" && turnCount > 0 && (
          <>
            <button
              onClick={onContinue}
              disabled={isLoading}
              className="w-full px-4 py-2.5 bg-color-moderator/20 text-color-moderator border border-color-moderator/40 rounded-lg
                         font-tech text-xs tracking-wider uppercase
                         hover:bg-color-moderator/30 hover:border-color-moderator/60
                         disabled:opacity-50 disabled:cursor-not-allowed
                         transition-all duration-200 btn-interactive
                         shadow-sm hover:shadow-color-moderator/20"
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-3 h-3 border-2 border-color-moderator/30 border-t-color-moderator rounded-full animate-smooth-spin" />
                  Continuing...
                </span>
              ) : (
                "Continue (30s)"
              )}
            </button>
            <button
              onClick={onStop}
              disabled={isLoading}
              className="w-full px-4 py-2 bg-surface-secondary text-text-secondary border border-border-primary rounded-lg
                         font-tech text-xs tracking-wider uppercase
                         hover:bg-surface-tertiary hover:text-text-primary
                         disabled:opacity-50 disabled:cursor-not-allowed
                         transition-all duration-200 btn-interactive"
            >
              Stop & Complete
            </button>
          </>
        )}

        {/* Running state - stop button */}
        {phase === "running" && (
          <button
            onClick={onStop}
            disabled={isLoading}
            className="w-full px-4 py-2.5 bg-surface-secondary text-text-secondary border border-border-primary rounded-lg
                       font-tech text-xs tracking-wider uppercase
                       hover:bg-surface-tertiary hover:text-text-primary
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-all duration-200 btn-interactive"
          >
            {isLoading ? "Stopping..." : "Stop Simulation"}
          </button>
        )}

        {/* Completed state - download options */}
        {phase === "completed" && (
          <>
            <button
              onClick={onDownloadMarkdown}
              className="w-full px-4 py-2.5 bg-color-moderator/20 text-color-moderator border border-color-moderator/40 rounded-lg
                         font-tech text-xs tracking-wider uppercase
                         hover:bg-color-moderator/30 hover:border-color-moderator/60
                         transition-all duration-200 btn-interactive
                         shadow-sm hover:shadow-color-moderator/20"
            >
              Download Transcript
            </button>
            <button
              onClick={onDownloadJSON}
              className="w-full px-4 py-2 bg-surface-secondary text-text-muted border border-border-primary rounded-lg
                         font-tech text-xs tracking-wider uppercase
                         hover:bg-surface-tertiary hover:text-text-secondary
                         transition-all duration-200 btn-interactive"
            >
              Download JSON
            </button>
            <button
              onClick={onReset}
              className="w-full px-4 py-2 text-text-muted
                         font-tech text-xs tracking-wider uppercase
                         hover:text-text-secondary
                         transition-all duration-200"
            >
              New Simulation
            </button>
          </>
        )}
      </div>
    </div>
  );
}
