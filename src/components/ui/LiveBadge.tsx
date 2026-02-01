"use client";

interface LiveBadgeProps {
  isLive: boolean;
}

export function LiveBadge({ isLive }: LiveBadgeProps) {
  if (!isLive) return null;

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-color-live/10 dark:bg-color-live/20 border border-color-live/30 relative overflow-hidden">
      {/* Animated scan line */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-color-live/10 to-transparent animate-scan-line" />

      {/* Pulsing dot */}
      <div className="relative">
        <div className="w-2 h-2 rounded-full bg-color-live animate-soft-pulse" />
        <div className="absolute inset-0 w-2 h-2 rounded-full bg-color-live animate-ping opacity-75" />
      </div>

      {/* LIVE text */}
      <span className="text-xs font-tech font-bold tracking-widest text-color-live dark:text-red-400">
        LIVE
      </span>
    </div>
  );
}
