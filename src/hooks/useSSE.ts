"use client";

import { useState, useCallback } from "react";

interface SSEChunk {
  type: "connected" | "chunk" | "done" | "error";
  content?: unknown;
  error?: string;
}

export function useSSE() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [chunks, setChunks] = useState<SSEChunk[]>([]);
  const [error, setError] = useState<string | null>(null);

  const stream = useCallback(async (message: string, threadId: string) => {
    setIsStreaming(true);
    setChunks([]);
    setError(null);

    try {
      const response = await fetch("/api/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, threadId }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();

      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data) {
              try {
                const parsed = JSON.parse(data) as SSEChunk;
                setChunks((prev) => [...prev, parsed]);

                if (parsed.type === "error") {
                  setError(parsed.error || "Unknown error");
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Stream failed";
      setError(errorMessage);
    } finally {
      setIsStreaming(false);
    }
  }, []);

  const reset = useCallback(() => {
    setChunks([]);
    setError(null);
  }, []);

  return { stream, chunks, isStreaming, error, reset };
}
