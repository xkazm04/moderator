"use client";

interface HudFrameProps {
  children: React.ReactNode;
  className?: string;
}

export function HudFrame({ children, className = "" }: HudFrameProps) {
  return (
    <div className={`relative ${className}`}>
      {/* Corner brackets */}
      <CornerBracket position="top-left" />
      <CornerBracket position="top-right" />
      <CornerBracket position="bottom-left" />
      <CornerBracket position="bottom-right" />

      {/* Content */}
      {children}
    </div>
  );
}

function CornerBracket({
  position,
}: {
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right";
}) {
  const positionClasses = {
    "top-left": "top-0 left-0",
    "top-right": "top-0 right-0 -scale-x-100",
    "bottom-left": "bottom-0 left-0 -scale-y-100",
    "bottom-right": "bottom-0 right-0 -scale-x-100 -scale-y-100",
  };

  return (
    <svg
      className={`absolute w-4 h-4 text-border-secondary dark:text-color-moderator/40 transition-colors duration-300 ${positionClasses[position]}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      {/* L-shaped bracket */}
      <path d="M1 15 L1 1 L15 1" />
      {/* Accent dot */}
      <circle cx="1" cy="1" r="1.5" fill="currentColor" className="opacity-60" />
    </svg>
  );
}

// Data readout strip component
export function DataReadout() {
  return (
    <div className="w-full h-6 bg-surface-secondary/50 dark:bg-surface-tertiary/30 border-b border-border-primary overflow-hidden relative">
      {/* Scrolling text */}
      <div className="absolute inset-y-0 flex items-center animate-scroll-text whitespace-nowrap">
        <StatusItem label="SYS" value="ONLINE" color="text-color-success" />
        <Separator />
        <StatusItem label="PROTOCOL" value="NEUTRAL" color="text-color-moderator" />
        <Separator />
        <StatusItem label="LATENCY" value="<50MS" color="text-color-user-a" />
        <Separator />
        <StatusItem label="ENCRYPTION" value="AES-256" color="text-color-user-b" />
        <Separator />
        <StatusItem label="MODE" value="FACILITATED" color="text-color-moderator" />
        <Separator />
        {/* Duplicate for seamless loop */}
        <StatusItem label="SYS" value="ONLINE" color="text-color-success" />
        <Separator />
        <StatusItem label="PROTOCOL" value="NEUTRAL" color="text-color-moderator" />
        <Separator />
        <StatusItem label="LATENCY" value="<50MS" color="text-color-user-a" />
        <Separator />
        <StatusItem label="ENCRYPTION" value="AES-256" color="text-color-user-b" />
        <Separator />
        <StatusItem label="MODE" value="FACILITATED" color="text-color-moderator" />
      </div>
    </div>
  );
}

function StatusItem({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <span className="flex items-center gap-1.5 px-4 font-tech text-xs tracking-wider">
      <span className="text-text-muted">{label}:</span>
      <span className={color}>{value}</span>
    </span>
  );
}

function Separator() {
  return (
    <span className="text-border-secondary dark:text-color-moderator/30">|</span>
  );
}
