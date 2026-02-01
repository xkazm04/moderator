"use client";

import { ThemeToggle } from "@/components/ThemeProvider";
import { DataReadout, HudFrame } from "@/components/ui/HudFrame";
import { GridBackground } from "@/components/ui/GridBackground";
import { DataParticles } from "@/components/ui/DataParticles";

interface ThreePanelLayoutProps {
  children: React.ReactNode;
  sessionId?: string | null;
  phase?: "waiting" | "confirming" | "active" | "ended" | null;
}

export function ThreePanelLayout({
  children,
  sessionId,
  phase,
}: ThreePanelLayoutProps) {
  // Get ambient class based on phase
  const ambientClass =
    phase === "active"
      ? "ambient-active"
      : phase === "confirming"
        ? "ambient-confirming"
        : "ambient-waiting";

  return (
    <div className={`min-h-screen bg-bg-primary transition-colors duration-300 flex flex-col crt-scanlines ${ambientClass}`}>
      {/* Atmosphere effects */}
      <GridBackground phase={phase} intensity={0.7} />
      <DataParticles isActive={phase === "active"} density={20} />

      {/* Data Readout Strip */}
      <DataReadout />

      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border-primary bg-surface-primary panel-holographic">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-text-primary font-tech tracking-wide">
            MODERATOR
          </h1>
          {sessionId && (
            <span className="text-xs text-text-muted font-mono px-2 py-1 bg-surface-secondary rounded border border-border-primary dark:border-color-moderator/20">
              {sessionId.slice(0, 8)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content with HUD Frame */}
      <HudFrame className="flex-1 p-4">
        <main className="grid grid-cols-[1fr_auto_1fr] gap-4 h-full">{children}</main>
      </HudFrame>
    </div>
  );
}
