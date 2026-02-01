"use client";

import { useState, useEffect, useRef } from "react";
import { useSSE, Message } from "@/hooks/useSSE";

interface UserPanelProps {
  side: "left" | "right";
  label: string;
  sessionId: string | null;
  sessionPhase: "waiting" | "confirming" | "active" | "ended" | null;
  slotState: { occupied: boolean; confirmed: boolean } | null;
  currentUserId: string | null;
  isCurrentUserSlot: boolean;
  onJoin: () => void;
  onConfirm: () => void;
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
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Use SSE hook for messaging (only active for current user's slot)
  const { messages, isStreaming, error, sendMessage, loadHistory } = useSSE({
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

  // Accent colors based on side
  const accentColor = side === "left" ? "blue" : "green";
  const accentBg = side === "left" ? "bg-blue-500" : "bg-green-500";
  const accentBorder = side === "left" ? "border-l-4 border-blue-500" : "border-r-4 border-green-500";
  const accentButton = side === "left"
    ? "bg-blue-500 hover:bg-blue-600"
    : "bg-green-500 hover:bg-green-600";

  // Render content based on state
  const renderContent = () => {
    // No session yet
    if (!sessionId || !sessionPhase) {
      return (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <span className="text-sm">Loading session...</span>
        </div>
      );
    }

    // Slot available - show join button
    if (!slotState?.occupied && !isCurrentUserSlot) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <button
            onClick={onJoin}
            className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} transition-colors`}
          >
            Join as {label}
          </button>
          <span className="text-sm text-gray-400">Click to claim this slot</span>
        </div>
      );
    }

    // Waiting phase - current user joined, waiting for other
    if (sessionPhase === "waiting") {
      if (isCurrentUserSlot) {
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2">
            <div className={`w-4 h-4 rounded-full ${accentBg} animate-pulse`} />
            <span className="text-sm text-gray-600">You joined as {label}</span>
            <span className="text-sm text-gray-400">Waiting for other participant...</span>
          </div>
        );
      } else {
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <button
              onClick={onJoin}
              className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} transition-colors`}
            >
              Join as {label}
            </button>
            <span className="text-sm text-gray-400">Click to claim this slot</span>
          </div>
        );
      }
    }

    // Confirming phase - both joined, need to confirm
    if (sessionPhase === "confirming") {
      if (isCurrentUserSlot) {
        if (!slotState?.confirmed) {
          return (
            <div className="flex-1 flex flex-col items-center justify-center gap-4">
              <span className="text-sm text-gray-600">Both participants have joined!</span>
              <button
                onClick={onConfirm}
                className={`px-6 py-3 rounded-lg text-white font-medium ${accentButton} transition-colors`}
              >
                Ready to Start
              </button>
            </div>
          );
        } else {
          return (
            <div className="flex-1 flex flex-col items-center justify-center gap-2">
              <div className={`w-4 h-4 rounded-full ${accentBg}`} />
              <span className="text-sm text-gray-600">You are ready</span>
              <span className="text-sm text-gray-400">Waiting for other to confirm...</span>
            </div>
          );
        }
      } else {
        // Show other user's status
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2">
            <div className={`w-4 h-4 rounded-full ${slotState?.confirmed ? accentBg : "bg-gray-300"}`} />
            <span className="text-sm text-gray-600">{label}</span>
            <span className="text-sm text-gray-400">
              {slotState?.confirmed ? "Ready" : "Not ready yet"}
            </span>
          </div>
        );
      }
    }

    // Active phase - show chat interface
    if (sessionPhase === "active") {
      if (isCurrentUserSlot) {
        return (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Messages container */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-2 min-h-0">
              {messages.length === 0 && (
                <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
                  Start the conversation...
                </div>
              )}
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  isOwnMessage={msg.side === side}
                  accentColor={accentColor}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Error display */}
            {error && (
              <div className="px-2 py-1 text-sm text-red-600 bg-red-50 rounded">
                {error}
              </div>
            )}

            {/* Input area */}
            <div className="flex gap-2 p-2 border-t border-gray-100">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                disabled={isStreaming}
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 disabled:opacity-50"
              />
              <button
                onClick={handleSend}
                disabled={isStreaming || !inputValue.trim()}
                className={`px-4 py-2 rounded-lg text-white font-medium ${accentButton} transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isStreaming ? "..." : "Send"}
              </button>
            </div>
          </div>
        );
      } else {
        // Read-only view for other user's panel
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-2">
            <div className={`w-4 h-4 rounded-full ${accentBg}`} />
            <span className="text-sm text-gray-600">{label}</span>
            <span className="text-sm text-gray-400">Conversation in progress</span>
          </div>
        );
      }
    }

    // Ended phase
    if (sessionPhase === "ended") {
      return (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <span className="text-sm">Session ended</span>
        </div>
      );
    }

    // Default fallback
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400">
        <span className="text-sm">Waiting to join...</span>
      </div>
    );
  };

  return (
    <div
      className={`flex flex-col bg-white rounded-lg shadow-md p-4 min-w-[300px] h-full ${accentBorder}`}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-4 pb-2 border-b">
        <div className={`w-3 h-3 rounded-full ${accentBg}`} />
        <span className="font-medium text-gray-700">{label}</span>
        {isCurrentUserSlot && (
          <span className="text-xs text-gray-400 ml-auto">(You)</span>
        )}
      </div>

      {/* Content */}
      {renderContent()}
    </div>
  );
}

// Message bubble component
function MessageBubble({
  message,
  isOwnMessage,
  accentColor,
}: {
  message: Message;
  isOwnMessage: boolean;
  accentColor: "blue" | "green";
}) {
  if (message.type === "ai") {
    // AI/Moderator message - centered with purple styling
    return (
      <div className="flex justify-center">
        <div className="max-w-[85%] px-3 py-2 rounded-lg bg-purple-100 text-purple-900 text-sm">
          <div className="text-xs text-purple-600 mb-1 font-medium">Moderator</div>
          <div className="whitespace-pre-wrap">{message.content}</div>
        </div>
      </div>
    );
  }

  // Human message
  const bgColor = isOwnMessage
    ? accentColor === "blue"
      ? "bg-blue-500 text-white"
      : "bg-green-500 text-white"
    : "bg-gray-100 text-gray-900";

  return (
    <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[75%] px-3 py-2 rounded-lg ${bgColor} text-sm`}>
        <div className="whitespace-pre-wrap">{message.content}</div>
      </div>
    </div>
  );
}
