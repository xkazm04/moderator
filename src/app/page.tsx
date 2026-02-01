"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ThreePanelLayout } from "@/components/layout/ThreePanelLayout";
import { UserPanel } from "@/components/layout/UserPanel";
import { ModeratorPanel } from "@/components/layout/ModeratorPanel";
import { useSession } from "@/hooks/useSession";
import { useSSE } from "@/hooks/useSSE";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { LiveBadge } from "@/components/ui/LiveBadge";
import { SessionTimer } from "@/components/ui/SessionTimer";

export default function Home() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [mySlot, setMySlot] = useState<"left" | "right" | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);

  // Use session hook for state management
  const { session, isLoading, error, joinSlot, confirmPresence, setTopics } =
    useSession(sessionId);

  // Audio player hook for moderator speech
  const { initAudio, playAudio, isInitialized: audioEnabled } = useAudioPlayer();

  // Callback for moderator messages to trigger audio
  const handleModeratorMessage = useCallback(
    (content: string) => {
      playAudio(content);
    },
    [playAudio]
  );

  // Use SSE hook at page level for moderator messages
  const { messages: sseMessages, loadIntroduction } = useSSE({
    sessionId,
    userId,
    side: mySlot,
    onModeratorMessage: handleModeratorMessage,
  });

  // Extract moderator data from SSE messages
  const introduction = sseMessages.find(
    (m) => m.moderatorType === "introduction"
  )?.content;

  const recentModeratorMsg = sseMessages
    .filter(
      (m) => m.moderatorType === "guidance" || m.moderatorType === "intervention"
    )
    .slice(-1)[0];

  // Initialize session and user on mount
  useEffect(() => {
    const initSession = async () => {
      // Get or create user ID from localStorage
      let storedUserId = localStorage.getItem("moderator-user-id");
      if (!storedUserId) {
        storedUserId = crypto.randomUUID();
        localStorage.setItem("moderator-user-id", storedUserId);
      }
      setUserId(storedUserId);

      // Check URL for existing session ID
      const urlSessionId = searchParams.get("sessionId");

      if (urlSessionId) {
        setSessionId(urlSessionId);
      } else {
        // Create new session
        try {
          const response = await fetch("/api/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "create" }),
          });

          if (!response.ok) {
            throw new Error("Failed to create session");
          }

          const data = await response.json();
          const newSessionId = data.id;

          // Update URL with session ID (without adding to history)
          router.replace(`?sessionId=${newSessionId}`);
          setSessionId(newSessionId);
        } catch (err) {
          console.error("Failed to initialize session:", err);
        }
      }

      setIsInitializing(false);
    };

    initSession();
  }, [searchParams, router]);

  // Check if current user has already joined a slot (on page load/refresh)
  useEffect(() => {
    if (session && userId && !mySlot) {
      // Check localStorage to track which slot user joined
      const storedSlot = localStorage.getItem(`moderator-slot-${sessionId}`);
      if (storedSlot === "left" || storedSlot === "right") {
        setMySlot(storedSlot);
      }
    }
  }, [session, userId, mySlot, sessionId]);

  // Track session start time when it becomes active
  useEffect(() => {
    if (session?.phase === "active" && !sessionStartTime) {
      setSessionStartTime(Date.now());
    } else if (session?.phase !== "active") {
      setSessionStartTime(null);
    }
  }, [session?.phase, sessionStartTime]);

  // Load moderator introduction when session becomes active
  useEffect(() => {
    if (session?.phase === "active") {
      loadIntroduction();
    }
  }, [session?.phase, loadIntroduction]);

  // Handle joining a slot
  const handleJoin = useCallback(
    async (slot: "left" | "right") => {
      if (!userId || !sessionId) return;

      const success = await joinSlot(slot, userId);
      if (success) {
        setMySlot(slot);
        // Persist slot choice in localStorage for page refresh
        localStorage.setItem(`moderator-slot-${sessionId}`, slot);
      }
    },
    [userId, sessionId, joinSlot]
  );

  // Handle confirming presence (with optional topics)
  const handleConfirm = useCallback(async (topics: string[]) => {
    if (!userId) return;
    // Set topics first if any were provided
    if (topics.length > 0) {
      await setTopics(userId, topics);
    }
    await confirmPresence(userId);
  }, [userId, confirmPresence, setTopics]);

  // Handle navigating to simulation test page
  const handleSimulateDebate = useCallback(() => {
    router.push("/test?preset=politicalDebate&autoStart=true");
  }, [router]);

  // Loading state
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-primary">
        <div className="flex flex-col items-center gap-4 animate-fade-in-up">
          <div className="w-8 h-8 border-2 border-color-moderator border-t-transparent rounded-full animate-smooth-spin" />
          <span className="text-text-muted font-tech text-sm tracking-wide animate-soft-pulse">
            INITIALIZING SESSION
          </span>
        </div>
      </div>
    );
  }

  return (
    <ThreePanelLayout sessionId={sessionId} phase={session?.phase}>
      {/* Status bar */}
      <div className="col-span-3 flex items-center justify-between gap-4 -mt-2 mb-2 px-2">
        {/* Left: Live badge + Test button */}
        <div className="flex-1 flex flex-col gap-2 justify-start items-start">
          <LiveBadge isLive={session?.phase === "active"} />
          <button
            onClick={handleSimulateDebate}
            className="text-xs font-tech px-3 py-1.5 bg-color-moderator/10 hover:bg-color-moderator/20 text-color-moderator border border-color-moderator/30 rounded-full transition-colors"
          >
            Simulate Political Debate
          </button>
        </div>

        {/* Center: Phase status */}
        <div className="flex items-center gap-3 animate-fade-in">
          {session && (
            <>
              <span
                className={`text-xs font-tech tracking-wider px-3 py-1 rounded-full border transition-colors duration-300 ${
                  session.phase === "active"
                    ? "bg-green-500/10 text-green-400 border-green-500/30 dark:bg-green-500/20 dark:text-green-300 badge-active"
                    : session.phase === "confirming"
                      ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30 dark:bg-yellow-500/20 dark:text-yellow-300 animate-soft-pulse"
                      : session.phase === "waiting"
                        ? "bg-blue-500/10 text-blue-600 border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-300"
                        : "bg-surface-secondary text-text-muted border-border-primary"
                }`}
              >
                {session.phase.toUpperCase()}
              </span>
              {isLoading && (
                <span className="text-xs text-text-muted animate-shimmer">
                  syncing...
                </span>
              )}
            </>
          )}
        </div>

        {/* Right: Session timer */}
        <div className="flex-1 flex justify-end">
          <SessionTimer
            startTime={sessionStartTime}
            isActive={session?.phase === "active"}
          />
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="col-span-3 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2 text-sm text-red-400 mb-2">
          {error}
        </div>
      )}

      {/* Panels */}
      <UserPanel
        side="left"
        label="User A"
        sessionId={sessionId}
        sessionPhase={session?.phase ?? null}
        slotState={session?.slots.left ?? null}
        currentUserId={userId}
        isCurrentUserSlot={mySlot === "left"}
        onJoin={() => handleJoin("left")}
        onConfirm={handleConfirm}
      />
      <ModeratorPanel
        introduction={introduction}
        recentMessage={
          recentModeratorMsg
            ? {
                content: recentModeratorMsg.content,
                moderatorType: recentModeratorMsg.moderatorType!,
              }
            : undefined
        }
        onInitAudio={initAudio}
        audioEnabled={audioEnabled}
      />
      <UserPanel
        side="right"
        label="User B"
        sessionId={sessionId}
        sessionPhase={session?.phase ?? null}
        slotState={session?.slots.right ?? null}
        currentUserId={userId}
        isCurrentUserSlot={mySlot === "right"}
        onJoin={() => handleJoin("right")}
        onConfirm={handleConfirm}
      />
    </ThreePanelLayout>
  );
}
