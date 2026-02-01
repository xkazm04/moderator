"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { SimulationMessage } from "@/lib/simulation/types";

interface SSEEvent {
  type: string;
  timestamp?: number;
  speaker?: "A" | "B";
  speakerName?: string;
  content?: string;
  turnNumber?: number;
  totalTurns?: number;
  status?: string;
  message?: string;
  simulationId?: string;
}

interface UseSimulationSSEOptions {
  onMessage?: (message: SimulationMessage) => void;
  onBurstComplete?: (totalTurns: number, status: string) => void;
  onError?: (error: string) => void;
}

interface UseSimulationSSEReturn {
  messages: SimulationMessage[];
  isStreaming: boolean;
  error: string | null;
  connect: (simulationId: string) => void;
  disconnect: () => void;
  clearMessages: () => void;
}

export function useSimulationSSE(options: UseSimulationSSEOptions = {}): UseSimulationSSEReturn {
  const [messages, setMessages] = useState<SimulationMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readerRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { onMessage, onBurstComplete, onError } = options;

  const disconnect = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (readerRef.current) {
      readerRef.current.cancel();
      readerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const connect = useCallback(async (simulationId: string) => {
    // Disconnect any existing connection
    disconnect();

    setIsStreaming(true);
    setError(null);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch(`/api/simulation/stream?simulationId=${simulationId}`, {
        signal: abortController.signal,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to connect to simulation stream");
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      readerRef.current = reader;
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        // Process complete lines
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? ""; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const event: SSEEvent = JSON.parse(line.slice(6));

              switch (event.type) {
                case "connected":
                  // Connection established
                  break;

                case "speaker_message":
                  if (event.speaker && event.content && event.turnNumber !== undefined) {
                    const message: SimulationMessage = {
                      id: crypto.randomUUID(),
                      speaker: event.speaker,
                      speakerName: event.speakerName ?? `Speaker ${event.speaker}`,
                      content: event.content,
                      timestamp: event.timestamp ?? Date.now(),
                      turnNumber: event.turnNumber,
                    };
                    setMessages((prev) => [...prev, message]);
                    onMessage?.(message);
                  }
                  break;

                case "moderator_message":
                  if (event.content && event.turnNumber !== undefined) {
                    const message: SimulationMessage = {
                      id: crypto.randomUUID(),
                      speaker: "moderator",
                      speakerName: "Moderator",
                      content: event.content,
                      timestamp: event.timestamp ?? Date.now(),
                      turnNumber: event.turnNumber,
                    };
                    setMessages((prev) => [...prev, message]);
                    onMessage?.(message);
                  }
                  break;

                case "burst_complete":
                  onBurstComplete?.(event.totalTurns ?? 0, event.status ?? "paused");
                  break;

                case "error":
                  setError(event.message ?? "Unknown error");
                  onError?.(event.message ?? "Unknown error");
                  break;
              }
            } catch (parseError) {
              console.error("Failed to parse SSE event:", parseError);
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const errorMessage = err instanceof Error ? err.message : "Connection failed";
        setError(errorMessage);
        onError?.(errorMessage);
      }
    } finally {
      setIsStreaming(false);
    }
  }, [disconnect, onMessage, onBurstComplete, onError]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    messages,
    isStreaming,
    error,
    connect,
    disconnect,
    clearMessages,
  };
}
