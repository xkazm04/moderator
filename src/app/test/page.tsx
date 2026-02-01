"use client";

import { useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ThreePanelLayout } from "@/components/layout/ThreePanelLayout";
import { SetupForm } from "@/components/simulation/SetupForm";
import { SpeakerPanel } from "@/components/simulation/SpeakerPanel";
import { ControlPanel } from "@/components/simulation/ControlPanel";
import { useSimulation } from "@/hooks/useSimulation";
import { SIMULATION_PRESETS, type PresetKey } from "@/lib/simulation/presets";

function TestPageContent() {
  const searchParams = useSearchParams();
  const simulation = useSimulation();
  const hasInitialized = useRef(false);

  // Handle preset and autoStart params
  useEffect(() => {
    if (hasInitialized.current) return;

    const presetKey = searchParams.get("preset") as PresetKey | null;
    const autoStart = searchParams.get("autoStart") === "true";

    if (presetKey && SIMULATION_PRESETS[presetKey]) {
      hasInitialized.current = true;
      const preset = SIMULATION_PRESETS[presetKey];

      simulation.create(preset).then((success) => {
        if (success && autoStart) {
          // Small delay to let state settle, then start
          setTimeout(() => simulation.start(), 100);
        }
      });
    }
  }, [searchParams, simulation]);

  // Map simulation phase to session phase for ThreePanelLayout
  const layoutPhase =
    simulation.phase === "running"
      ? "active"
      : simulation.phase === "paused"
        ? "confirming"
        : simulation.phase === "completed"
          ? "ended"
          : "waiting";

  return (
    <ThreePanelLayout
      sessionId={simulation.simulationId}
      phase={layoutPhase}
    >
      {/* Status Bar - spans all columns */}
      <div className="col-span-3 flex items-center justify-between gap-4 -mt-2 mb-2 px-2">
        {/* Left: Mode badge */}
        <div className="flex-1 flex justify-start">
          <span className="text-xs text-color-moderator font-tech px-3 py-1 bg-color-moderator/10 rounded-full border border-color-moderator/30">
            SIMULATION MODE
          </span>
        </div>

        {/* Center: Phase status */}
        <div className="flex items-center gap-3 animate-fade-in">
          <span
            className={`text-xs font-tech tracking-wider px-3 py-1 rounded-full border transition-colors duration-300 ${
              simulation.phase === "running"
                ? "bg-green-500/10 text-green-400 border-green-500/30 badge-active"
                : simulation.phase === "paused"
                  ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30 animate-soft-pulse"
                  : simulation.phase === "completed"
                    ? "bg-color-moderator/10 text-color-moderator border-color-moderator/30"
                    : "bg-blue-500/10 text-blue-600 border-blue-500/30"
            }`}
          >
            {simulation.phase === "idle" ? "SETUP" : simulation.phase.toUpperCase()}
          </span>
          {simulation.turnCount > 0 && (
            <span className="text-xs text-text-muted">
              {simulation.turnCount} turns
            </span>
          )}
        </div>

        {/* Right: Topics */}
        <div className="flex-1 flex justify-end">
          {simulation.config && (
            <span className="text-xs text-text-muted truncate max-w-48">
              {simulation.config.topics.join(", ")}
            </span>
          )}
        </div>
      </div>

      {/* Error Display */}
      {simulation.error && (
        <div className="col-span-3 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2 text-sm text-red-400 mb-2 animate-fade-in">
          {simulation.error}
        </div>
      )}

      {/* Setup Phase - Full width centered form */}
      {simulation.phase === "idle" && (
        <div className="col-span-3 flex items-center justify-center animate-fade-in py-8">
          <div className="w-full max-w-4xl">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-tech tracking-wide text-text-primary mb-2">
                Configure Simulation
              </h2>
              <p className="text-text-secondary">
                Define topics and speaker characteristics for the AI-moderated dialogue
              </p>
            </div>
            <SetupForm
              onSubmit={simulation.create}
              isLoading={simulation.isLoading}
            />
          </div>
        </div>
      )}

      {/* Active Simulation - Three Panel Layout */}
      {simulation.phase !== "idle" && simulation.config && (
        <>
          {/* Speaker A Panel */}
          <SpeakerPanel
            side="A"
            config={simulation.config.speakerA}
            messages={simulation.messages}
            isRunning={simulation.phase === "running"}
            otherSpeakerName={simulation.config.speakerB.name}
          />

          {/* Control Panel (Moderator) */}
          <ControlPanel
            phase={simulation.phase}
            turnCount={simulation.turnCount}
            isLoading={simulation.isLoading}
            onStart={simulation.start}
            onContinue={simulation.continue_}
            onStop={simulation.stop}
            onDownloadJSON={() => simulation.downloadTranscription("json")}
            onDownloadMarkdown={() => simulation.downloadTranscription("markdown")}
            onReset={simulation.reset}
          />

          {/* Speaker B Panel */}
          <SpeakerPanel
            side="B"
            config={simulation.config.speakerB}
            messages={simulation.messages}
            isRunning={simulation.phase === "running"}
            otherSpeakerName={simulation.config.speakerA.name}
          />
        </>
      )}
    </ThreePanelLayout>
  );
}

export default function TestPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-bg-primary">
        <div className="flex flex-col items-center gap-4 animate-fade-in-up">
          <div className="w-8 h-8 border-2 border-color-moderator border-t-transparent rounded-full animate-smooth-spin" />
          <span className="text-text-muted font-tech text-sm tracking-wide animate-soft-pulse">
            LOADING SIMULATION
          </span>
        </div>
      </div>
    }>
      <TestPageContent />
    </Suspense>
  );
}
