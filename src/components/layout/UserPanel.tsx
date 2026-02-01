"use client";

import { useState, useEffect, useRef } from "react";
import { useSSE } from "@/hooks/useSSE";
import { motion, AnimatePresence, buttonMotion } from "@/components/motion";
import { MessageBubble } from "@/components/ui/MessageBubble";

interface UserPanelProps {
  side: "left" | "right";
  label: string;
  sessionId: string | null;
  sessionPhase: "waiting" | "confirming" | "prep" | "active" | "ended" | null;
  slotState: { occupied: boolean; confirmed: boolean } | null;
  currentUserId: string | null;
  isCurrentUserSlot: boolean;
  onJoin: () => void;
  onConfirm: (topics: string[]) => void;
}

export function UserPanel({
  side,
  label,
  sessionId,
  sessionPhase,
  slotState,
  currentUserId,
  isCurrentUserSlot,
  onJoin,
  onConfirm,
}: UserPanelProps) {
  const [inputValue, setInputValue] = useState("");
  const [localTopics, setLocalTopics] = useState<string[]>([]);
  const [topicsText, setTopicsText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Parse topics from textarea on change
  const handleTopicsChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setTopicsText(text);
    // Split by newlines, filter empty lines
    const topics = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    setLocalTopics(topics);
  };

  // Handle confirm with topics
  const handleConfirmWithTopics = () => {
    onConfirm(localTopics);
  };

  // Use SSE hook for messaging (only active for current user's slot)
  const { messages, isStreaming, error, isMuted, muteReason, sendMessage, loadHistory } = useSSE({
    sessionId: isCurrentUserSlot ? sessionId : null,
    userId: isCurrentUserSlot ? currentUserId : null,
    side: isCurrentUserSlot ? side : null,
  });

  // Load history when session becomes active
  useEffect(() => {
    if (sessionPhase === "active" && isCurrentUserSlot && sessionId) {
      loadHistory();
    }
  }, [sessionPhase, isCurrentUserSlot, sessionId, loadHistory]);

  // Auto-scroll to newest messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    const content = inputValue.trim();
    if (!content || isStreaming) return;

    setInputValue("");
    await sendMessage(content);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Theme-aware accent classes based on side
  const isLeft = side === "left";
  const accentDot = isLeft ? "bg-color-user-a" : "bg-color-user-b";
  const accentBorder = isLeft
    ? "border-l-4 border-color-user-a"
    : "border-r-4 border-color-user-b";
  const accentButton = isLeft
    ? "bg-color-user-a hover:bg-cyan-400 dark:hover:bg-cyan-300"
    : "bg-color-user-b hover:bg-lime-400 dark:hover:bg-lime-300";
  const accentRing = isLeft
    ? "focus:ring-color-user-a"
    : "focus:ring-color-user-b";

  // Render content based on state
  const renderContent = () => {
    // No session yet
    if (!sessionId || !sessionPhase) {
      return (
        <div className="flex-1 flex items-center justify-center text-text-muted">
          <span className="text-sm font-tech tracking-wide">
            LOADING SESSION...
          </span>
        </div>
      );
    }

    // Slot available - show join button
    if (!slotState?.occupied && !isCurrentUserSlot) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <motion.button
            onClick={onJoin}
            {...buttonMotion}
            className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} shadow-md hover:shadow-lg`}
          >
            Join as {label}
          </motion.button>
          <span className="text-sm text-text-muted">
            Click to claim this slot
          </span>
        </div>
      );
    }

    // Waiting phase - current user joined, waiting for other
    if (sessionPhase === "waiting") {
      if (isCurrentUserSlot) {
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 phase-content">
            <div className={`w-4 h-4 rounded-full ${accentDot} animate-soft-pulse`} />
            <span className="text-sm text-text-secondary">
              You joined as {label}
            </span>
            <span className="text-sm text-text-muted animate-shimmer">
              Waiting for other participant...
            </span>
          </div>
        );
      } else {
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <button
              onClick={onJoin}
              className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} btn-interactive shadow-md hover:shadow-lg`}
            >
              Join as {label}
            </button>
            <span className="text-sm text-text-muted">
              Click to claim this slot
            </span>
          </div>
        );
      }
    }

    // Confirming phase - both joined, need to confirm
    if (sessionPhase === "confirming") {
      if (isCurrentUserSlot) {
        if (!slotState?.confirmed) {
          return (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4">
              <span className="text-sm text-text-secondary">
                Both participants have joined!
              </span>
              <div className="w-full max-w-sm">
                <label className="block text-xs text-text-muted mb-1 font-tech">
                  DISCUSSION TOPICS (optional)
                </label>
                <textarea
                  value={topicsText}
                  onChange={handleTopicsChange}
                  placeholder="Enter topics for discussion (one per line)..."
                  className={`w-full h-24 px-3 py-2 bg-surface-secondary border border-border-primary rounded-lg
                            text-text-primary placeholder:text-text-muted text-sm
                            focus:outline-none focus:ring-2 ${accentRing} focus:border-transparent
                            resize-none transition-colors duration-200`}
                />
                {localTopics.length > 0 && (
                  <span className="text-xs text-text-muted mt-1 block">
                    {localTopics.length} topic{localTopics.length !== 1 ? "s" : ""} entered
                  </span>
                )}
              </div>
              <motion.button
                onClick={handleConfirmWithTopics}
                {...buttonMotion}
                className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} shadow-md hover:shadow-lg`}
              >
                Ready to Start
              </motion.button>
            </div>
          );
        } else {
          return (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 phase-content">
              <div className={`w-4 h-4 rounded-full ${accentDot} animate-soft-pulse`} />
              <span className="text-sm text-text-secondary">You are ready</span>
              <span className="text-sm text-text-muted animate-shimmer">
                Waiting for other to confirm...
              </span>
            </div>
          );
        }
      } else {
        // Show other user's status
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2">
            <div
              className={`w-4 h-4 rounded-full ${slotState?.confirmed ? accentDot : "bg-surface-tertiary"}`}
            />
            <span className="text-sm text-text-secondary">{label}</span>
            <span className="text-sm text-text-muted">
              {slotState?.confirmed ? "Ready" : "Not ready yet"}
            </span>
          </div>
        );
      }
    }

    // Prep phase - research running
    if (sessionPhase === "prep") {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 phase-content">
          <div className={`w-4 h-4 rounded-full ${accentDot} animate-soft-pulse`} />
          <span className="text-sm text-text-secondary">Preparing session...</span>
          <span className="text-sm text-text-muted animate-shimmer">
            Researching topics...
          </span>
        </div>
      );
    }

    // Active phase - show chat interface
    if (sessionPhase === "active") {
      if (isCurrentUserSlot) {
        return (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Messages container */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-2 min-h-0 scrollbar-thin messages-container">
              {messages.length === 0 && (
                <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
                  Start the conversation...
                </div>
              )}
              <AnimatePresence mode="popLayout">
                {messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    isOwnMessage={msg.side === side}
                    side={side}
                  />
                ))}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>

            {/* Error display */}
            {error && (
              <div className="px-2 py-1 text-sm text-red-400 bg-red-500/10 rounded border border-red-500/20">
                {error}
              </div>
            )}

            {/* Mute banner - persistent indicator */}
            {isMuted && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mx-2 mb-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-sm text-red-400 font-medium">
                    You have been muted
                  </span>
                </div>
                {muteReason && (
                  <p className="text-xs text-red-400/70 mt-1 ml-4">{muteReason}</p>
                )}
              </motion.div>
            )}

            {/* Input area */}
            <div className="flex gap-2 p-2 border-t border-border-primary">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isMuted ? "You are muted" : "Type a message..."}
                disabled={isStreaming || isMuted}
                className={`flex-1 px-3 py-2 bg-surface-secondary border border-border-primary rounded-lg
                          text-text-primary placeholder:text-text-muted
                          focus:outline-none focus:ring-2 ${accentRing} focus:border-transparent
                          disabled:opacity-50 disabled:cursor-not-allowed
                          ${isMuted ? "bg-red-500/5 border-red-500/20" : ""}
                          transition-colors duration-200`}
              />
              <motion.button
                onClick={handleSend}
                disabled={isStreaming || !inputValue.trim() || isMuted}
                whileHover={!isStreaming && inputValue.trim() && !isMuted ? { scale: 1.02 } : {}}
                whileTap={!isStreaming && inputValue.trim() && !isMuted ? { scale: 0.98 } : {}}
                className={`px-4 py-2 rounded-lg text-white font-medium ${accentButton}
                          disabled:opacity-50 disabled:cursor-not-allowed transition-colors`}
              >
                {isMuted ? "Muted" : isStreaming ? (
                  <span className="flex items-center gap-1">
                    <span className="w-1 h-1 rounded-full bg-current animate-dot-bounce-1" />
                    <span className="w-1 h-1 rounded-full bg-current animate-dot-bounce-2" />
                    <span className="w-1 h-1 rounded-full bg-current animate-dot-bounce-3" />
                  </span>
                ) : (
                  "Send"
                )}
              </motion.button>
            </div>
          </div>
        );
      } else {
        // Read-only view for other user's panel
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2">
            <div className={`w-4 h-4 rounded-full ${accentDot}`} />
            <span className="text-sm text-text-secondary">{label}</span>
            <span className="text-sm text-text-muted">
              Conversation in progress
            </span>
          </div>
        );
      }
    }

    // Ended phase
    if (sessionPhase === "ended") {
      return (
        <div className="flex-1 flex items-center justify-center text-text-muted">
          <span className="text-sm font-tech">SESSION ENDED</span>
        </div>
      );
    }

    // Default fallback
    return (
      <div className="flex-1 flex items-center justify-center text-text-muted">
        <span className="text-sm">Waiting to join...</span>
      </div>
    );
  };

  // Panel personality classes
  const panelNeon = isLeft ? "panel-neon-user-a" : "panel-neon-user-b";
  const headerGlow = isLeft ? "panel-header-user-a" : "panel-header-user-b";
  const presenceIndicator = isLeft
    ? "presence-indicator-user-a"
    : "presence-indicator-user-b";

  return (
    <div
      className={`flex flex-col bg-surface-primary rounded-lg shadow-soft p-4 min-w-[300px] h-[calc(100vh-140px)] ${accentBorder} panel-neon ${panelNeon} panel-holographic transition-all duration-300`}
    >
      {/* Header */}
      <div className={`flex items-center gap-2 mb-4 pb-2 panel-header-glow ${headerGlow}`}>
        <div className={`w-3 h-3 rounded-full ${accentDot} presence-indicator ${presenceIndicator}`} />
        <span className="font-medium text-text-primary">{label}</span>
        {isCurrentUserSlot && (
          <span className="text-xs text-text-muted ml-auto font-tech">
            (YOU)
          </span>
        )}
      </div>

      {/* Content */}
      {renderContent()}
    </div>
  );
}
