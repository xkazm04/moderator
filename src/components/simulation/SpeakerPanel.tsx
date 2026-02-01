"use client";

import { useEffect, useRef } from "react";
import type { SimulationMessage, SpeakerConfig } from "@/lib/simulation/types";

interface SpeakerPanelProps {
  side: "A" | "B";
  config: SpeakerConfig;
  messages: SimulationMessage[];
  isRunning: boolean;
  otherSpeakerName: string;
}

export function SpeakerPanel({
  side,
  config,
  messages,
  isRunning,
  otherSpeakerName,
}: SpeakerPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Theme-aware accent classes based on side (matching UserPanel)
  const isLeft = side === "A";
  const accentDot = isLeft ? "bg-color-user-a" : "bg-color-user-b";
  const accentBorder = isLeft
    ? "border-l-4 border-color-user-a"
    : "border-r-4 border-color-user-b";
  const panelNeon = isLeft ? "panel-neon-user-a" : "panel-neon-user-b";
  const headerGlow = isLeft ? "panel-header-user-a" : "panel-header-user-b";
  const presenceIndicator = isLeft
    ? "presence-indicator-user-a"
    : "presence-indicator-user-b";
  const accentText = isLeft ? "text-color-user-a" : "text-color-user-b";

  return (
    <div
      className={`flex flex-col bg-surface-primary rounded-lg shadow-soft p-4 min-w-[300px] h-[calc(100vh-180px)] ${accentBorder} panel-neon ${panelNeon} panel-holographic transition-all duration-300`}
    >
      {/* Header - matching UserPanel */}
      <div className={`flex items-center gap-2 mb-3 pb-2 panel-header-glow ${headerGlow}`}>
        <div className={`w-3 h-3 rounded-full ${accentDot} ${isRunning ? "animate-soft-pulse" : ""} presence-indicator ${presenceIndicator}`} />
        <span className="font-medium text-text-primary">{config.name}</span>
        <span className={`text-xs ${accentText} ml-auto font-tech tracking-wide`}>
          SIMULATED
        </span>
      </div>

      {/* Characteristics summary */}
      <div className="mb-3 px-1">
        <p className="text-xs text-text-muted line-clamp-2">{config.characteristics}</p>
      </div>

      {/* Messages container - matching UserPanel active state */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-2 min-h-0 scrollbar-thin messages-container">
        {messages.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
            {isRunning ? (
              <span className="flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${accentDot} animate-dot-bounce-1`} />
                <span className={`w-1.5 h-1.5 rounded-full ${accentDot} animate-dot-bounce-2`} />
                <span className={`w-1.5 h-1.5 rounded-full ${accentDot} animate-dot-bounce-3`} />
              </span>
            ) : (
              <span className="font-tech tracking-wide">AWAITING START...</span>
            )}
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            currentSide={side}
            speakerAName={side === "A" ? config.name : otherSpeakerName}
            speakerBName={side === "B" ? config.name : otherSpeakerName}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Status indicator at bottom */}
      {isRunning && messages.length > 0 && (
        <div className="pt-2 border-t border-border-primary">
          <div className="flex items-center justify-center gap-2 text-xs text-text-muted">
            <span className={`w-2 h-2 rounded-full ${accentDot} animate-soft-pulse`} />
            <span className="font-tech tracking-wide">GENERATING...</span>
          </div>
        </div>
      )}
    </div>
  );
}

// Format timestamp
function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

interface MessageBubbleProps {
  message: SimulationMessage;
  currentSide: "A" | "B";
  speakerAName: string;
  speakerBName: string;
}

function MessageBubble({ message, currentSide, speakerAName, speakerBName }: MessageBubbleProps) {
  const isOwnMessage = message.speaker === currentSide;
  const isModerator = message.speaker === "moderator";

  // Moderator message - centered with moderator accent (matching UserPanel)
  if (isModerator) {
    return (
      <div className="flex justify-center message-enter">
        <div className="message-bubble message-moderator max-w-[85%] px-3 py-2 rounded-lg bg-color-moderator/10 dark:bg-color-moderator/20 text-text-primary text-sm border border-color-moderator/20">
          <div className="text-xs text-color-moderator mb-1 font-medium font-tech tracking-wide">
            MODERATOR
          </div>
          <div className="whitespace-pre-wrap">{message.content}</div>
          <div className="message-timestamp text-color-moderator/60">
            {formatTime(message.timestamp)}
          </div>
        </div>
      </div>
    );
  }

  // Human/speaker message (matching UserPanel style)
  const isLeft = message.speaker === "A";
  const bgColor = isOwnMessage
    ? isLeft
      ? "bg-color-user-a text-white"
      : "bg-color-user-b text-gray-900 dark:text-gray-100"
    : "bg-surface-tertiary text-text-primary";

  const bubbleTail = isOwnMessage ? "message-bubble-right" : "message-bubble-left";
  const bubbleShadow = isOwnMessage ? "message-own" : "message-other";
  const timestampColor = isOwnMessage
    ? isLeft
      ? "text-white/60"
      : "text-gray-700 dark:text-gray-300"
    : "text-text-muted";

  const speakerName = message.speaker === "A" ? speakerAName : speakerBName;
  const speakerAccent = message.speaker === "A" ? "text-color-user-a" : "text-color-user-b";

  return (
    <div className={`flex ${isOwnMessage ? "justify-end" : "justify-start"} message-enter`}>
      <div className={`message-bubble ${bubbleTail} ${bubbleShadow} ${bgColor} text-sm`}>
        {!isOwnMessage && (
          <div className={`text-xs ${speakerAccent} mb-1 font-medium font-tech tracking-wide`}>
            {speakerName.toUpperCase()}
          </div>
        )}
        <div className="whitespace-pre-wrap">{message.content}</div>
        <div className={`message-timestamp ${timestampColor}`}>
          {formatTime(message.timestamp)}
        </div>
      </div>
    </div>
  );
}
