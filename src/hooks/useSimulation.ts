"use client";

import { useState, useCallback } from "react";
import { useSimulationSSE } from "./useSimulationSSE";
import type { SimulationConfig, SimulationMessage, SimulationStatus } from "@/lib/simulation/types";

export type SimulationPhase = "idle" | "configuring" | "running" | "paused" | "completed";

interface UseSimulationReturn {
  // State
  simulationId: string | null;
  phase: SimulationPhase;
  config: SimulationConfig | null;
  messages: SimulationMessage[];
  turnCount: number;
  error: string | null;
  isLoading: boolean;

  // Actions
  create: (config: SimulationConfig) => Promise<boolean>;
  start: () => Promise<boolean>;
  continue_: () => Promise<boolean>;
  stop: () => Promise<boolean>;
  downloadTranscription: (format: "json" | "markdown") => void;
  reset: () => void;
}

export function useSimulation(): UseSimulationReturn {
  const [simulationId, setSimulationId] = useState<string | null>(null);
  const [phase, setPhase] = useState<SimulationPhase>("idle");
  const [config, setConfig] = useState<SimulationConfig | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // SSE hook for real-time message updates
  const sse = useSimulationSSE({
    onBurstComplete: (totalTurns, status) => {
      setTurnCount(totalTurns);
      if (status === "paused") {
        setPhase("paused");
      } else if (status === "completed") {
        setPhase("completed");
      }
    },
    onError: (err) => {
      setError(err);
      setPhase("paused");
    },
  });

  // Create a new simulation
  const create = useCallback(async (newConfig: SimulationConfig): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          config: newConfig,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to create simulation");
      }

      const data = await response.json();
      setSimulationId(data.simulationId);
      setConfig(newConfig);
      setPhase("paused");
      sse.clearMessages();
      setTurnCount(0);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create simulation");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [sse]);

  // Start the simulation (first burst)
  const start = useCallback(async (): Promise<boolean> => {
    if (!simulationId) return false;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          simulationId,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to start simulation");
      }

      setPhase("running");
      // Connect to SSE stream
      sse.connect(simulationId);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start simulation");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, sse]);

  // Continue the simulation (subsequent bursts)
  const continue_ = useCallback(async (): Promise<boolean> => {
    if (!simulationId) return false;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "continue",
          simulationId,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to continue simulation");
      }

      setPhase("running");
      // Connect to SSE stream
      sse.connect(simulationId);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to continue simulation");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, sse]);

  // Stop the simulation
  const stop = useCallback(async (): Promise<boolean> => {
    if (!simulationId) return false;

    // Disconnect SSE first
    sse.disconnect();

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "stop",
          simulationId,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to stop simulation");
      }

      const data = await response.json();
      setTurnCount(data.turnCount ?? turnCount);
      setPhase("completed");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stop simulation");
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [simulationId, turnCount, sse]);

  // Download transcription
  const downloadTranscription = useCallback((format: "json" | "markdown") => {
    if (!simulationId) return;
    window.open(`/api/simulation/transcription?simulationId=${simulationId}&format=${format}`, "_blank");
  }, [simulationId]);

  // Reset to start over
  const reset = useCallback(() => {
    sse.disconnect();
    sse.clearMessages();
    setSimulationId(null);
    setPhase("idle");
    setConfig(null);
    setTurnCount(0);
    setError(null);
  }, [sse]);

  return {
    simulationId,
    phase,
    config,
    messages: sse.messages,
    turnCount,
    error: error ?? sse.error,
    isLoading: isLoading || sse.isStreaming,

    create,
    start,
    continue_,
    stop,
    downloadTranscription,
    reset,
  };
}
