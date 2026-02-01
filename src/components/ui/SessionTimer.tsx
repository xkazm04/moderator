"use client";

import { useState, useEffect } from "react";

interface SessionTimerProps {
  startTime: number | null;
  isActive: boolean;
}

export function SessionTimer({ startTime, isActive }: SessionTimerProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!isActive || !startTime) {
      setElapsed(0);
      return;
    }

    const updateElapsed = () => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);

    return () => clearInterval(interval);
  }, [isActive, startTime]);

  const hours = Math.floor(elapsed / 3600);
  const minutes = Math.floor((elapsed % 3600) / 60);
  const seconds = elapsed % 60;

  const formatDigit = (n: number, digits: number = 2) =>
    n.toString().padStart(digits, "0");

  if (!isActive) {
    return (
      <div className="font-mono text-sm text-text-muted tracking-wider opacity-50">
        --:--:--
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      {/* Timer display */}
      <div className="font-mono text-sm text-text-primary tracking-wider bg-surface-secondary px-3 py-1.5 rounded border border-border-primary dark:border-color-user-a/30">
        <span className="text-color-user-a">{formatDigit(hours)}</span>
        <span className="text-text-muted mx-0.5 animate-soft-pulse">:</span>
        <span className="text-color-user-a">{formatDigit(minutes)}</span>
        <span className="text-text-muted mx-0.5 animate-soft-pulse">:</span>
        <span className="text-color-user-a">{formatDigit(seconds)}</span>
      </div>
    </div>
  );
}
