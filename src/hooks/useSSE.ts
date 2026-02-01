"use client";

import { useState, useCallback, useRef } from "react";

export interface Message {
  id: string;
  content: string;
  side: "left" | "right" | null;
  timestamp: number;
  type: "human" | "ai";
  moderatorType?: "introduction" | "guidance" | "intervention";
}

export interface FactCheck {
  id: string;
  claim: string;
  verdict: "supported" | "refuted" | "inconclusive";
  summary: string;
  sources: Array<{ title: string; url: string }>;
  timestamp: number;
}

export interface UseSSEOptions {
  sessionId: string | null;
  userId: string | null;
  side: "left" | "right" | null;
  /** Callback when moderator message arrives (for audio playback) */
  onModeratorMessage?: (content: string, type: string) => void;
}

interface UseSSEReturn {
  messages: Message[];
  factChecks: FactCheck[];
  isStreaming: boolean;
  error: string | null;
  isMuted: boolean;
  muteReason: string | null;
  sendMessage: (content: string) => Promise<void>;
  loadHistory: () => Promise<void>;
  loadIntroduction: () => Promise<void>;
}

export function useSSE(options: UseSSEOptions): UseSSEReturn {
  const { sessionId, userId, side, onModeratorMessage } = options;
  const [messages, setMessages] = useState<Message[]>([]);
  const [factChecks, setFactChecks] = useState<FactCheck[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [muteReason, setMuteReason] = useState<string | null>(null);

  // Auto-clear timeout for fact-checks (30 seconds)
  const FACT_CHECK_DISPLAY_MS = 30000;

  // Track if we've loaded history to avoid duplicate loads
  const historyLoaded = useRef(false);
  // Track if introduction has been loaded
  const introductionLoaded = useRef(false);

  const loadHistory = useCallback(async (): Promise<void> => {
    if (!sessionId) return;

    try {
      const response = await fetch(`/api/messages?sessionId=${encodeURIComponent(sessionId)}`);

      if (!response.ok) {
        throw new Error(`Failed to load history: ${response.status}`);
      }

      const data = await response.json();
      setMessages(data.messages || []);
      historyLoaded.current = true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load history";
      setError(errorMessage);
    }
  }, [sessionId]);

  const sendMessage = useCallback(async (content: string): Promise<void> => {
    if (!sessionId || !userId || !side) {
      setError("Session context not available");
      return;
    }

    setIsStreaming(true);
    setError(null);

    // Add human message immediately (optimistic update)
    const humanMessage: Message = {
      id: crypto.randomUUID(),
      content,
      side,
      timestamp: Date.now(),
      type: "human",
    };
    setMessages((prev) => [...prev, humanMessage]);

    try {
      const response = await fetch("/api/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, sessionId, userId, side }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.code === "USER_MUTED") {
          setIsMuted(true);
          setMuteReason("You are currently muted");
          throw new Error("You are muted and cannot send messages");
        }
        throw new Error(`HTTP error: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();

      let buffer = "";
      let aiContent = "";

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
                const parsed = JSON.parse(data);

                if (parsed.type === "chunk" && parsed.content) {
                  // LangGraph streamMode: "messages" returns [message, metadata] tuples
                  // The message is the first element, content is in message.content
                  const chunk = parsed.content;
                  if (Array.isArray(chunk) && chunk.length >= 1) {
                    const messageObj = chunk[0];
                    // Only process AI messages (not human echoes)
                    if (messageObj?.content && messageObj?._getType?.() !== "human") {
                      aiContent += messageObj.content;
                    } else if (messageObj?.content && typeof messageObj?.kwargs?.content === "string") {
                      // Fallback: check serialized form
                      aiContent += messageObj.kwargs.content;
                    } else if (typeof messageObj?.content === "string" && !messageObj?.additional_kwargs?.userId) {
                      // Content without user metadata = AI message
                      aiContent += messageObj.content;
                    }
                  }
                }

                // Handle moderator events (intervention/guidance)
                if (parsed.type === "moderator" && parsed.content) {
                  const moderatorMessage: Message = {
                    id: crypto.randomUUID(),
                    content: parsed.content,
                    side: null,
                    timestamp: Date.now(),
                    type: "ai",
                    moderatorType: parsed.moderatorType as "intervention" | "guidance",
                  };
                  setMessages((prev) => [...prev, moderatorMessage]);

                  // Trigger audio callback for moderator speech
                  onModeratorMessage?.(parsed.content, parsed.moderatorType);
                }

                // Handle fact-check events
                if (parsed.type === "fact_check") {
                  const newFactCheck: FactCheck = {
                    id: crypto.randomUUID(),
                    claim: parsed.claim,
                    verdict: parsed.verdict,
                    summary: parsed.summary,
                    sources: parsed.sources,
                    timestamp: parsed.timestamp,
                  };
                  // Add new fact-check and filter out old ones (>30 seconds)
                  setFactChecks((prev) => [
                    ...prev.filter(
                      (fc) => Date.now() - fc.timestamp < FACT_CHECK_DISPLAY_MS
                    ),
                    newFactCheck,
                  ]);
                }

                // Handle mute state change events
                if (parsed.type === "mute_state_change") {
                  if (parsed.targetUserId === userId) {
                    setIsMuted(parsed.muted);
                    setMuteReason(parsed.muted ? parsed.reason : null);
                  }
                  // Add mute notification to messages for visibility
                  // Only add message if this user is the target
                  if (parsed.targetUserId === userId) {
                    const muteMessage: Message = {
                      id: crypto.randomUUID(),
                      content: parsed.muted
                        ? `You have been muted: ${parsed.reason}`
                        : "You have been unmuted. You may resume participating.",
                      side: null,
                      timestamp: parsed.timestamp,
                      type: "ai",
                      moderatorType: "intervention",
                    };
                    setMessages((prev) => [...prev, muteMessage]);
                  }
                }

                if (parsed.type === "done") {
                  // Add complete AI message
                  if (aiContent.trim()) {
                    const aiMessage: Message = {
                      id: crypto.randomUUID(),
                      content: aiContent,
                      side: null, // AI messages have no side
                      timestamp: Date.now(),
                      type: "ai",
                    };
                    setMessages((prev) => [...prev, aiMessage]);
                  }
                }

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
  }, [sessionId, userId, side, onModeratorMessage]);

  /**
   * Load moderator introduction from session API.
   * Adds as first AI message with moderatorType: "introduction" if available.
   */
  const loadIntroduction = useCallback(async (): Promise<void> => {
    if (!sessionId || introductionLoaded.current) return;

    try {
      const response = await fetch(`/api/session?id=${encodeURIComponent(sessionId)}`);

      if (!response.ok) {
        throw new Error(`Failed to load session: ${response.status}`);
      }

      const data = await response.json();

      if (data.introduction) {
        // Check if introduction is already in messages to avoid duplicates
        setMessages((prev) => {
          const hasIntroduction = prev.some(
            (m) => m.moderatorType === "introduction"
          );
          if (hasIntroduction) {
            return prev;
          }

          // Add introduction as first message
          const introMessage: Message = {
            id: crypto.randomUUID(),
            content: data.introduction,
            side: null,
            timestamp: data.startedAt || Date.now(),
            type: "ai",
            moderatorType: "introduction",
          };

          // Trigger audio callback for introduction
          onModeratorMessage?.(data.introduction, "introduction");

          return [introMessage, ...prev];
        });

        introductionLoaded.current = true;
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to load introduction";
      setError(errorMessage);
    }
  }, [sessionId, onModeratorMessage]);

  return { messages, factChecks, isStreaming, error, isMuted, muteReason, sendMessage, loadHistory, loadIntroduction };
}
