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
        <div className="flex items-center justify-center gap-2">
          <p className="text-sm text-text-secondary font-tech tracking-wide panel-header-glow panel-header-moderator inline-block px-2">
            AI MODERATOR
          </p>
          {/* Audio indicator/toggle */}
          <button
            onClick={onInitAudio}
            className={`p-1 rounded transition-colors ${
              audioEnabled
                ? "text-color-moderator"
                : "text-slate-500 hover:text-slate-400"
            }`}
            title={audioEnabled ? "Audio enabled" : "Click to enable audio"}
            aria-label={audioEnabled ? "Audio enabled" : "Enable audio"}
          >
            {audioEnabled ? (
              // Speaker with sound waves
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 001.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 11-1.06-1.06 8.25 8.25 0 000-11.668.75.75 0 010-1.06z" />
                <path d="M15.932 7.757a.75.75 0 011.061 0 6 6 0 010 8.486.75.75 0 01-1.06-1.061 4.5 4.5 0 000-6.364.75.75 0 010-1.06z" />
              </svg>
            ) : (
              // Speaker muted
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 001.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.659 1.905h1.93l4.5 4.5c.945.945 2.561.276 2.561-1.06V4.06zM17.78 9.22a.75.75 0 10-1.06 1.06L18.44 12l-1.72 1.72a.75.75 0 001.06 1.06l1.72-1.72 1.72 1.72a.75.75 0 101.06-1.06L20.56 12l1.72-1.72a.75.75 0 00-1.06-1.06l-1.72 1.72-1.72-1.72z" />
              </svg>
            )}
          </button>
        </div>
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
