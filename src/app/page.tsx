"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ThreePanelLayout } from "@/components/layout/ThreePanelLayout";
import { UserPanel } from "@/components/layout/UserPanel";
import { ModeratorPanel } from "@/components/layout/ModeratorPanel";
import { useSession } from "@/hooks/useSession";

export default function Home() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [mySlot, setMySlot] = useState<"left" | "right" | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Use session hook for state management
  const { session, isLoading, error, joinSlot, confirmPresence, refresh } = useSession(sessionId);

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
      // Check if user is in left slot
      if (session.slots.left?.occupied) {
        // We need to check userId - but session doesn't expose userId in public state
        // For now, we'll rely on localStorage to track which slot user joined
        const storedSlot = localStorage.getItem(`moderator-slot-${sessionId}`);
        if (storedSlot === "left" || storedSlot === "right") {
          setMySlot(storedSlot);
        }
      }
    }
  }, [session, userId, mySlot, sessionId]);

  // Handle joining a slot
  const handleJoin = useCallback(async (slot: "left" | "right") => {
    if (!userId || !sessionId) return;

    const success = await joinSlot(slot, userId);
    if (success) {
      setMySlot(slot);
      // Persist slot choice in localStorage for page refresh
      localStorage.setItem(`moderator-slot-${sessionId}`, slot);
    }
  }, [userId, sessionId, joinSlot]);

  // Handle confirming presence
  const handleConfirm = useCallback(async () => {
    if (!userId) return;
    await confirmPresence(userId);
  }, [userId, confirmPresence]);

  // Loading state
  if (isInitializing) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">Initializing session...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col">
      {/* Session header */}
      <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-sm font-medium text-gray-700">Moderator</h1>
          {sessionId && (
            <span className="text-xs text-gray-400 font-mono">
              Session: {sessionId.slice(0, 8)}...
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {session && (
            <span className={`text-xs px-2 py-1 rounded ${
              session.phase === "active"
                ? "bg-green-100 text-green-700"
                : session.phase === "confirming"
                ? "bg-yellow-100 text-yellow-700"
                : session.phase === "waiting"
                ? "bg-blue-100 text-blue-700"
                : "bg-gray-100 text-gray-700"
            }`}>
              {session.phase}
            </span>
          )}
          {isLoading && (
            <span className="text-xs text-gray-400">syncing...</span>
          )}
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Main content */}
      <div className="flex-1">
        <ThreePanelLayout>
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
          <ModeratorPanel />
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
      </div>
    </main>
  );
}
