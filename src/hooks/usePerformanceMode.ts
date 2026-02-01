"use client";

import { useState, useEffect } from "react";

export interface PerformanceState {
  isLowPower: boolean;
  prefersReducedMotion: boolean;
  isLowEnd: boolean;
  performanceMode: "full" | "reduced" | "minimal";
}

export function usePerformanceMode(): PerformanceState {
  const [state, setState] = useState<PerformanceState>({
    isLowPower: false,
    prefersReducedMotion: false,
    isLowEnd: false,
    performanceMode: "full",
  });

  useEffect(() => {
    // Check reduced motion preference
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const prefersReducedMotion = motionQuery.matches;

    // Check for low-end device heuristics
    const deviceMemory = (navigator as { deviceMemory?: number }).deviceMemory;
    const hardwareConcurrency = navigator.hardwareConcurrency || 4;
    const isLowEnd = (deviceMemory && deviceMemory < 4) || hardwareConcurrency < 4;

    // Determine performance mode
    let performanceMode: PerformanceState["performanceMode"] = "full";
    if (prefersReducedMotion) {
      performanceMode = "minimal";
    } else if (isLowEnd) {
      performanceMode = "reduced";
    }

    setState({
      isLowPower: false, // Will be updated by battery API if available
      prefersReducedMotion,
      isLowEnd: isLowEnd || false,
      performanceMode,
    });

    // Listen for reduced motion changes
    const handleMotionChange = (e: MediaQueryListEvent) => {
      setState((prev) => ({
        ...prev,
        prefersReducedMotion: e.matches,
        performanceMode: e.matches ? "minimal" : prev.isLowEnd ? "reduced" : "full",
      }));
    };

    motionQuery.addEventListener("change", handleMotionChange);

    // Check battery status if available
    if ("getBattery" in navigator) {
      (navigator as { getBattery: () => Promise<{ charging: boolean; level: number }> })
        .getBattery()
        .then((battery) => {
          const isLowPower = !battery.charging && battery.level < 0.2;
          setState((prev) => ({
            ...prev,
            isLowPower,
            performanceMode:
              prev.prefersReducedMotion
                ? "minimal"
                : isLowPower || prev.isLowEnd
                  ? "reduced"
                  : "full",
          }));
        })
        .catch(() => {
          // Battery API not available, ignore
        });
    }

    return () => {
      motionQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return state;
}

// Utility to get animation settings based on performance mode
export function getAnimationSettings(mode: PerformanceState["performanceMode"]) {
  switch (mode) {
    case "minimal":
      return {
        duration: 0,
        stiffness: 500,
        damping: 50,
        useParticles: false,
        useGlows: false,
        useScanLines: false,
      };
    case "reduced":
      return {
        duration: 0.15,
        stiffness: 400,
        damping: 40,
        useParticles: false,
        useGlows: true,
        useScanLines: false,
      };
    default:
      return {
        duration: 0.3,
        stiffness: 300,
        damping: 30,
        useParticles: true,
        useGlows: true,
        useScanLines: true,
      };
  }
}
