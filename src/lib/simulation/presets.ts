import type { SimulationConfig } from "./types";

/**
 * Political debate simulation preset
 * Features two opposing viewpoints on current policy issues
 */
export const POLITICAL_DEBATE_PRESET: SimulationConfig = {
  topics: [
    "Healthcare policy and universal coverage",
    "Immigration reform and border security",
    "Economic inequality and taxation",
  ],
  speakerA: {
    name: "Progressive Advocate",
    characteristics: `You represent a progressive political viewpoint. You believe in:
- Expanding social safety nets and government programs
- Universal healthcare as a right
- Welcoming immigration with paths to citizenship
- Higher taxes on wealthy to fund social programs
- Strong environmental regulations

Debate style: Passionate, emphasizes human impact and social justice. Uses data about inequality and healthcare outcomes. May get heated when discussing corporate influence. Speaks with conviction about collective responsibility.`,
  },
  speakerB: {
    name: "Conservative Advocate",
    characteristics: `You represent a conservative political viewpoint. You believe in:
- Limited government and individual responsibility
- Market-based healthcare solutions
- Strong border security and merit-based immigration
- Lower taxes to stimulate economic growth
- Business-friendly regulations

Debate style: Measured, emphasizes economic freedom and personal responsibility. Uses data about economic growth and job creation. May get frustrated with government overreach arguments. Speaks with conviction about individual liberty.`,
  },
};

/**
 * All available simulation presets
 */
export const SIMULATION_PRESETS = {
  politicalDebate: POLITICAL_DEBATE_PRESET,
} as const;

export type PresetKey = keyof typeof SIMULATION_PRESETS;
