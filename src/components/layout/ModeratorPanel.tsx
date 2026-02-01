"use client";

import { useState, useEffect } from "react";
import { ModeratorSilhouette } from "@/components/ui/ModeratorSilhouette";

interface ModeratorMessage {
  content: string;
  moderatorType: "introduction" | "guidance" | "intervention";
}

interface FactCheck {
  id: string;
  claim: string;
  verdict: "supported" | "refuted" | "inconclusive";
  summary: string;
  sources: Array<{ title: string; url: string }>;
  timestamp: number;
}

interface ModeratorPanelProps {
  isProcessing?: boolean;
  introduction?: string;
  recentMessage?: ModeratorMessage;
  recentFactCheck?: FactCheck;
  /** Callback to initialize audio (must be called from user gesture) */
  onInitAudio?: () => void;
  /** Whether audio playback is enabled */
  audioEnabled?: boolean;
}

export function ModeratorPanel({
  isProcessing = false,
  introduction,
  recentMessage,
  recentFactCheck,
  onInitAudio,
  audioEnabled = false,
}: ModeratorPanelProps) {
  // Track whether to show the recent message (auto-hide after 10 seconds)
  const [showRecentMessage, setShowRecentMessage] = useState(false);
  const [displayedMessage, setDisplayedMessage] = useState<ModeratorMessage | null>(null);

  // Track whether to show fact-check (auto-hide after 15 seconds)
  const [showFactCheck, setShowFactCheck] = useState(false);
  const [displayedFactCheck, setDisplayedFactCheck] = useState<FactCheck | null>(null);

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

  // Handle fact-check display and auto-hide (15 seconds for fact-checks)
  useEffect(() => {
    if (recentFactCheck) {
      setDisplayedFactCheck(recentFactCheck);
      setShowFactCheck(true);

      const timer = setTimeout(() => {
        setShowFactCheck(false);
      }, 15000);

      return () => clearTimeout(timer);
    }
  }, [recentFactCheck]);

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

  // Get styling based on fact-check verdict
  const getVerdictStyle = (verdict: "supported" | "refuted" | "inconclusive") => {
    switch (verdict) {
      case "supported":
        return {
          bg: "bg-green-500/10",
          border: "border-green-500/30",
          text: "text-green-400",
          label: "SUPPORTED",
        };
      case "refuted":
        return {
          bg: "bg-red-500/10",
          border: "border-red-500/30",
          text: "text-red-400",
          label: "REFUTED",
        };
      default:
        return {
          bg: "bg-slate-500/10",
          border: "border-slate-500/30",
          text: "text-slate-400",
          label: "INCONCLUSIVE",
        };
    }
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

      {/* Fact-check display */}
      {showFactCheck && displayedFactCheck && (
        <div className="mt-6 max-w-xs animate-in fade-in slide-in-from-bottom-2 duration-300">
          {(() => {
            const style = getVerdictStyle(displayedFactCheck.verdict);
            return (
              <div className={`border rounded-lg px-4 py-3 ${style.bg} ${style.border}`}>
                <p className={`text-xs uppercase tracking-wider mb-2 ${style.text}`}>
                  FACT CHECK: {style.label}
                </p>
                <p className="text-xs text-slate-500 mb-2 italic">
                  &quot;{displayedFactCheck.claim}&quot;
                </p>
                <p className="text-sm text-slate-300 leading-relaxed mb-3">
                  {displayedFactCheck.summary}
                </p>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Sources:</p>
                  {displayedFactCheck.sources.map((source, idx) => (
                    <a
                      key={idx}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-xs text-blue-400 hover:text-blue-300 truncate"
                    >
                      {source.title || source.url}
                    </a>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
