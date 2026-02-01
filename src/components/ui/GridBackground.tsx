"use client";

import { useEffect, useRef } from "react";

interface GridBackgroundProps {
  phase?: "waiting" | "confirming" | "active" | "ended" | null;
  intensity?: number;
}

export function GridBackground({
  phase = "waiting",
  intensity = 1,
}: GridBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;
    let time = 0;

    // Get phase color
    const getPhaseColor = () => {
      switch (phase) {
        case "active":
          return { r: 168, g: 85, b: 247 }; // Purple
        case "confirming":
          return { r: 251, g: 191, b: 36 }; // Yellow/amber
        case "waiting":
        default:
          return { r: 34, g: 211, b: 238 }; // Cyan
      }
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      // Clear
      ctx.clearRect(0, 0, width, height);

      // Grid settings
      const gridSize = 40;
      const perspective = height * 0.6;
      const horizonY = height * 0.35;
      const color = getPhaseColor();

      // Pulsing opacity
      const pulseOpacity = 0.15 + Math.sin(time * 0.001) * 0.05;
      const baseOpacity = pulseOpacity * intensity;

      // Draw horizontal lines (perspective grid)
      for (let y = horizonY; y < height; y += gridSize) {
        const progress = (y - horizonY) / (height - horizonY);
        const opacity = baseOpacity * progress * 0.8;

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${opacity})`;
        ctx.lineWidth = 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Draw vertical lines with perspective
      const centerX = width / 2;
      const verticalLines = 20;
      const spacing = width / verticalLines;

      for (let i = -verticalLines / 2; i <= verticalLines / 2; i++) {
        const x = centerX + i * spacing;

        // Calculate perspective convergence
        const topX = centerX + (x - centerX) * 0.3;

        const opacity = baseOpacity * (1 - Math.abs(i) / (verticalLines / 2)) * 0.6;

        ctx.beginPath();
        ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${opacity})`;
        ctx.lineWidth = 0.5;
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Add glow at horizon
      const glowGradient = ctx.createLinearGradient(0, horizonY - 20, 0, horizonY + 40);
      glowGradient.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
      glowGradient.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, ${baseOpacity * 0.3})`);
      glowGradient.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);

      ctx.fillStyle = glowGradient;
      ctx.fillRect(0, horizonY - 20, width, 60);

      time += 16;
      animationId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationId);
    };
  }, [phase, intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-0 dark:opacity-100 transition-opacity duration-500"
      style={{ zIndex: 0 }}
    />
  );
}
