"use client";

import { useState, useEffect } from "react";
import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";

interface ModeratorMessage {
  content: string;
  moderatorType: "introduction" | "guidance" | "intervention";
}

interface ModeratorPanelProps {
  isProcessing?: boolean;
  introduction?: string;
  recentMessage?: ModeratorMessage;
}

export function ModeratorPanel({
  isProcessing = false,
  introduction,
  recentMessage,
}: ModeratorPanelProps) {
  // Track whether to show the recent message (auto-hide after 10 seconds)
  const [showRecentMessage, setShowRecentMessage] = useState(false);
  const [displayedMessage, setDisplayedMessage] = useState<ModeratorMessage | null>(null);

  // Handle recent message display and auto-hide
  useEffect(() => {
    if (recentMessage) {
      setDisplayedMessage(recentMessage);
      setShowRecentMessage(true);

      // Auto-hide after 10 seconds
      const timer = setTimeout(() => {
        setShowRecentMessage(false);
      }, 10000);

      return () => clearTimeout(timer);
    }
  }, [recentMessage]);

  // Get styling based on moderator message type
  const getMessageStyle = (type: "guidance" | "intervention") => {
    if (type === "intervention") {
      return {
        containerClass: "bg-amber-500/10 border-amber-500/30",
        textClass: "text-amber-400",
        label: "INTERVENTION",
      };
    }
    return {
      containerClass: "bg-blue-500/10 border-blue-500/30",
      textClass: "text-blue-400",
      label: "GUIDANCE",
    };
  };

  return (
    <div className="flex flex-col items-center justify-center px-8 py-4 min-w-[200px] h-[calc(100vh-140px)] relative">
      {/* Vertical neon lines on sides - visible in dark mode */}
      <div className="absolute left-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />
      <div className="absolute right-0 top-1/4 bottom-1/4 w-px bg-gradient-to-b from-transparent via-color-moderator/50 to-transparent dark:via-color-moderator opacity-0 dark:opacity-100 transition-opacity duration-300" />

      <ModeratorSilhouette isProcessing={isProcessing} />

      <div className="mt-4 text-center">
        <p className="text-sm text-text-secondary font-tech tracking-wide panel-header-glow panel-header-moderator inline-block px-2">
          AI MODERATOR
        </p>
      </div>

      {/* Introduction section - displayed below silhouette */}
      {introduction && (
        <div className="mt-6 max-w-xs animate-in fade-in duration-500">
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 text-center">
            Welcome
          </p>
          <p className="text-sm text-slate-400 text-center leading-relaxed">
            {introduction}
          </p>
        </div>
      )}

      {/* Recent moderator message (intervention/guidance) */}
      {showRecentMessage && displayedMessage && (
        <div className="mt-6 max-w-xs animate-in fade-in slide-in-from-bottom-2 duration-300">
          {(() => {
            const style = getMessageStyle(displayedMessage.moderatorType as "guidance" | "intervention");
            return (
              <div
                className={`border rounded-lg px-4 py-3 ${style.containerClass}`}
              >
                <p className={`text-xs uppercase tracking-wider mb-2 ${style.textClass}`}>
                  {style.label}
                </p>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {displayedMessage.content}
                </p>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
