"use client";

import {
  motion,
  messageVariants,
} from "@/components/motion";
import type { Message } from "@/hooks/useSSE";

/**
 * Format timestamp to HH:MM
 */
export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

interface MessageBubbleProps {
  message: Message;
  isOwnMessage: boolean;
  side: "left" | "right";
}

/**
 * Animated message bubble for chat interfaces
 */
export function MessageBubble({
  message,
  isOwnMessage,
  side,
}: MessageBubbleProps) {
  if (message.type === "ai") {
    // AI/Moderator message - centered with moderator accent
    return (
      <motion.div
        layout
        variants={messageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        className="flex justify-center"
      >
        <div className="message-bubble message-moderator max-w-[85%] px-3 py-2 rounded-lg bg-color-moderator/10 dark:bg-color-moderator/20 text-text-primary text-sm border border-color-moderator/20">
          <div className="text-xs text-color-moderator mb-1 font-medium font-tech tracking-wide">
            MODERATOR
          </div>
          <div className="whitespace-pre-wrap">{message.content}</div>
          <div className="message-timestamp text-color-moderator/60">
            {formatTime(message.timestamp)}
          </div>
        </div>
      </motion.div>
    );
  }

  // Human message
  const isLeft = side === "left";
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

  return (
    <motion.div
      layout
      variants={messageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}
    >
      <div className={`message-bubble ${bubbleTail} ${bubbleShadow} ${bgColor} text-sm`}>
        <div className="whitespace-pre-wrap">{message.content}</div>
        <div className={`message-timestamp ${timestampColor}`}>
          {formatTime(message.timestamp)}
        </div>
      </div>
    </motion.div>
  );
}
