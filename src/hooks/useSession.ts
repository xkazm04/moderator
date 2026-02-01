"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export interface SessionState {
  id: string;
  phase: "waiting" | "confirming" | "prep" | "active" | "ended";
  slots: {
    left: { occupied: boolean; confirmed: boolean } | null;
    right: { occupied: boolean; confirmed: boolean } | null;
  };
}

interface UseSessionReturn {
  session: SessionState | null;
  isLoading: boolean;
  error: string | null;
  joinSlot: (slot: "left" | "right", userId: string) => Promise<boolean>;
  confirmPresence: (userId: string) => Promise<boolean>;
  setTopics: (userId: string, topics: string[]) => Promise<boolean>;
  refresh: () => Promise<void>;
}

/**
 * Client-side session state management hook.
 * Polls for updates while phase is not "active".
 * Stops polling when session becomes active (SSE will handle updates).
 */
export function useSession(
  sessionId: string | null,
  pollingInterval: number = 3000
): UseSessionReturn {
  const [session, setSession] = useState<SessionState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Track session ID to detect changes
  const currentSessionId = useRef<string | null>(null);

  const fetchSession = useCallback(async (): Promise<SessionState | null> => {
    if (!sessionId) return null;

    try {
      const response = await fetch(`/api/session?id=${encodeURIComponent(sessionId)}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Session not found");
        }
        throw new Error(`Failed to fetch session: ${response.status}`);
      }

      return await response.json();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch session";
      throw new Error(message);
    }
  }, [sessionId]);

  const refresh = useCallback(async (): Promise<void> => {
    if (!sessionId) return;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchSession();
      setSession(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId, fetchSession]);

  const joinSlot = useCallback(
    async (slot: "left" | "right", userId: string): Promise<boolean> => {
      if (!sessionId) return false;

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "join",
            sessionId,
            slot,
            userId,
          }),
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Session not found");
          }
          throw new Error(`Failed to join slot: ${response.status}`);
        }

        const result = await response.json();

        if (result.success) {
          await refresh();
        }

        return result.success;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to join slot";
        setError(message);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, refresh]
  );

  const confirmPresence = useCallback(
    async (userId: string): Promise<boolean> => {
      if (!sessionId) return false;

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "confirm",
            sessionId,
            userId,
          }),
        });

        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Session not found");
          }
          throw new Error(`Failed to confirm presence: ${response.status}`);
        }

        const result = await response.json();

        if (result.success) {
          await refresh();
        }

        return result.success;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to confirm";
        setError(message);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId, refresh]
  );

  const setTopics = useCallback(
    async (userId: string, topics: string[]): Promise<boolean> => {
      if (!sessionId) return false;

      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "setTopics",
            sessionId,
            userId,
            topics,
          }),
        });
        return response.ok;
      } catch {
        return false;
      }
    },
    [sessionId]
  );

  // Fetch session on mount and when sessionId changes
  useEffect(() => {
    if (sessionId !== currentSessionId.current) {
      currentSessionId.current = sessionId;
      setSession(null);
      setError(null);

      if (sessionId) {
        refresh();
      }
    }
  }, [sessionId, refresh]);

  // Poll while phase is not "active" (keep polling during prep to detect transition)
  useEffect(() => {
    if (!sessionId || !session) return;

    // Stop polling when session is active or ended
    if (session.phase === "active" || session.phase === "ended") {
      return;
    }

    // Keep polling during prep phase to detect transition to active
    const intervalId = setInterval(() => {
      refresh();
    }, session.phase === "prep" ? 1000 : pollingInterval); // Faster polling during prep

    return () => clearInterval(intervalId);
  }, [sessionId, session?.phase, pollingInterval, refresh]);

  return {
    session,
    isLoading,
    error,
    joinSlot,
    confirmPresence,
    setTopics,
    refresh,
  };
}
