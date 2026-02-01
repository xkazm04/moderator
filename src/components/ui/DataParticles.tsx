"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  color: string;
}

interface DataParticlesProps {
  isActive?: boolean;
  density?: number;
}

export function DataParticles({
  isActive = true,
  density = 30,
}: DataParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;

    const colors = [
      "34, 211, 238", // Cyan (user A)
      "132, 204, 22", // Lime (user B)
      "232, 121, 249", // Magenta (moderator)
    ];

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      // Reinitialize particles on resize
      initParticles(rect.width, rect.height);
    };

    const initParticles = (width: number, height: number) => {
      particlesRef.current = [];
      const count = Math.floor((width * height) / (10000 / density));

      for (let i = 0; i < Math.min(count, 100); i++) {
        particlesRef.current.push(createParticle(width, height));
      }
    };

    const createParticle = (width: number, height: number): Particle => {
      const side = Math.random() > 0.5 ? "left" : "right";
      const x = side === "left" ? width * 0.15 : width * 0.85;

      return {
        x: x + (Math.random() - 0.5) * 100,
        y: Math.random() * height,
        vx: (side === "left" ? 1 : -1) * (0.2 + Math.random() * 0.3),
        vy: (Math.random() - 0.5) * 0.2,
        size: 1 + Math.random() * 2,
        opacity: 0.3 + Math.random() * 0.4,
        color: colors[Math.floor(Math.random() * colors.length)],
      };
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      if (!isActive) {
        animationId = requestAnimationFrame(draw);
        return;
      }

      particlesRef.current.forEach((particle, index) => {
        // Update position
        particle.x += particle.vx;
        particle.y += particle.vy;

        // Fade based on position (fade as they approach center)
        const centerX = width / 2;
        const distFromCenter = Math.abs(particle.x - centerX);
        const maxDist = width * 0.35;
        const fadeOpacity = Math.min(distFromCenter / maxDist, 1) * particle.opacity;

        // Draw particle
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${particle.color}, ${fadeOpacity})`;
        ctx.fill();

        // Draw trail
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * 10, particle.y - particle.vy * 10);
        ctx.strokeStyle = `rgba(${particle.color}, ${fadeOpacity * 0.3})`;
        ctx.lineWidth = particle.size * 0.5;
        ctx.stroke();

        // Reset if out of bounds or reached center
        if (
          particle.x < 0 ||
          particle.x > width ||
          particle.y < 0 ||
          particle.y > height ||
          distFromCenter < 50
        ) {
          particlesRef.current[index] = createParticle(width, height);
        }
      });

      animationId = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationId);
    };
  }, [isActive, density]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-0 dark:opacity-100 transition-opacity duration-500"
      style={{ zIndex: 1 }}
    />
  );
}
