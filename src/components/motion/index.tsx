"use client";

import { ReactNode } from "react";
import {
  motion,
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  Variants,
  MotionProps,
} from "framer-motion";

// Re-export commonly used items
export { motion, AnimatePresence, m };

// Motion provider with lazy loading for performance
export function MotionProvider({ children }: { children: ReactNode }) {
  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}

// Common animation variants
export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
};

export const fadeInDown: Variants = {
  initial: { opacity: 0, y: -12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98 },
};

export const slideInLeft: Variants = {
  initial: { opacity: 0, x: -20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -10 },
};

export const slideInRight: Variants = {
  initial: { opacity: 0, x: 20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 10 },
};

// Default transition for smooth animations
export const defaultTransition = {
  type: "spring" as const,
  stiffness: 300,
  damping: 30,
};

export const gentleTransition = {
  type: "spring" as const,
  stiffness: 200,
  damping: 25,
};

export const quickTransition = {
  type: "spring" as const,
  stiffness: 400,
  damping: 35,
};

// Stagger container for child animations
export const staggerContainer: Variants = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export const staggerContainerFast: Variants = {
  animate: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

// Button hover/tap animations
export const buttonMotion: MotionProps = {
  whileHover: { scale: 1.02, transition: quickTransition },
  whileTap: { scale: 0.98, transition: { duration: 0.1 } },
};

// Message animation for chat
export const messageVariants: Variants = {
  initial: { opacity: 0, y: 16, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: gentleTransition,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    transition: { duration: 0.15 },
  },
};

// Panel mount animations
export const panelVariants = {
  left: {
    initial: { opacity: 0, x: -30 },
    animate: { opacity: 1, x: 0, transition: defaultTransition },
  },
  right: {
    initial: { opacity: 0, x: 30 },
    animate: { opacity: 1, x: 0, transition: defaultTransition },
  },
  center: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1, transition: defaultTransition },
  },
};

// Hook to check for reduced motion preference
export function useReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Motion-wrapped div with sensible defaults
export function MotionDiv({
  children,
  className,
  variants = fadeIn,
  ...props
}: {
  children: ReactNode;
  className?: string;
  variants?: Variants;
} & MotionProps) {
  return (
    <motion.div
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}
