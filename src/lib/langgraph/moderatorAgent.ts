import { ChatAnthropic } from "@langchain/anthropic";
import { SystemMessage, HumanMessage, BaseMessage } from "@langchain/core/messages";
import { getUserWarnings, recordWarning } from "./interventionHistory";
import type { ResearchResult } from "../research/types";

/**
 * Result of evaluating a conversation for potential moderator intervention
 */
export interface EvaluationResult {
  shouldIntervene: boolean;
  message?: string;
  reason?: string;
}

/**
 * Graduated intervention levels from passive to mute
 */
export type InterventionLevel =
  | "passive_observation"   // No action, continue monitoring
  | "verbal_warning"        // Send warning message, no restrictions
  | "active_intervention"   // Direct guidance message
  | "mute";                 // Disable user input

/**
 * Decision from selectInterventionLevel
 */
export interface InterventionDecision {
  level: InterventionLevel;
  message?: string;
  targetUserId?: string;
  targetSide?: "left" | "right";
  reason: string;
}

// Direct ChatAnthropic instance for moderator functions
// Using same model as supervisor for consistency
const moderatorModel = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.6,
});

/**
 * Format research results into a context string for the moderator.
 */
function formatResearchContext(results: ResearchResult[]): string {
  if (!results || results.length === 0) return "";

  const parts = results.map((r) => {
    const factsList = r.keyFacts.length > 0
      ? `Key facts:\n${r.keyFacts.map((f) => `  - ${f}`).join("\n")}`
      : "";
    return `Topic: ${r.topic}\nSummary: ${r.summary}${factsList ? `\n${factsList}` : ""}`;
  });

  return parts.join("\n\n");
}

/**
 * Generate a moderator introduction for a session.
 * Uses direct LLM invocation to avoid polluting conversation state.
 *
 * @param sessionId - The session identifier
 * @param topics - Array of discussion topics (can be empty)
 * @param researchResults - Optional research results from prep phase
 * @returns Generated introduction text (2-3 sentences)
 */
export async function generateModeratorIntroduction(
  sessionId: string,
  topics: string[],
  researchResults?: ResearchResult[]
): Promise<string> {
  const topicsText = topics.length > 0 ? topics.join(", ") : null;
  const researchContext = researchResults ? formatResearchContext(researchResults) : "";

  const systemPrompt = `You are an AI conversation moderator. Generate a brief introduction (2-3 sentences) for the start of a moderated discussion.

Your introduction should:
1. Establish your role as a neutral facilitator
2. Set expectations for respectful dialogue
3. Reference the discussion topics if provided
${researchContext ? "4. Briefly acknowledge that you have background research on the topics (don't list all facts, just mention you're informed)" : ""}

Keep the tone professional but welcoming. Do not use emojis.${researchContext ? `\n\nBackground research on topics:\n${researchContext}` : ""}`;

  const userPrompt = topicsText
    ? `Generate an introduction for a discussion about: ${topicsText}`
    : `Generate a generic introduction for a facilitated discussion between two participants.`;

  const response = await moderatorModel.invoke([
    new SystemMessage(systemPrompt),
    new HumanMessage(userPrompt),
  ]);

  const content = typeof response.content === "string"
    ? response.content
    : response.content
        .map((c) => ("text" in c ? c.text : ""))
        .join("");

  return content.trim();
}

/**
 * Evaluate a conversation to decide whether moderator should intervene.
 * Uses direct LLM invocation with conversation history.
 *
 * @param messages - Array of conversation messages
 * @param turnCount - Current turn number in the conversation
 * @returns Evaluation result with intervention decision and optional message
 */
export async function evaluateConversation(
  messages: BaseMessage[],
  turnCount: number
): Promise<EvaluationResult> {
  const systemPrompt = `You are evaluating a conversation to decide if moderation is needed.

Intervene when:
- Tensions are escalating (aggressive language, personal attacks)
- Rapid back-and-forth without substance
- Conversation going off-topic
- One participant dominating

Do NOT intervene when:
- Natural, productive discussion
- Healthy disagreement with respect
- Conversation flowing well

Respond with exactly "[PASS]" if no intervention needed.
If intervening, provide a brief facilitative comment (1-2 sentences). Do not use emojis.`;

  const contextMessage = `Turn ${turnCount}. Evaluate the conversation and decide whether to intervene.`;

  const response = await moderatorModel.invoke([
    new SystemMessage(systemPrompt),
    ...messages,
    new HumanMessage(contextMessage),
  ]);

  const content = typeof response.content === "string"
    ? response.content
    : response.content
        .map((c) => ("text" in c ? c.text : ""))
        .join("");

  const trimmedContent = content.trim();

  if (trimmedContent === "[PASS]" || trimmedContent.includes("[PASS]")) {
    return { shouldIntervene: false };
  }

  return {
    shouldIntervene: true,
    message: trimmedContent,
    reason: "LLM evaluation triggered intervention",
  };
}

// Warning threshold before mute is allowed
const MUTE_WARNING_THRESHOLD = 2;

/**
 * Select intervention level based on conversation analysis and history.
 * Uses graduated escalation: passive -> warning -> intervention -> mute
 *
 * @param sessionId - Session identifier for history lookup
 * @param evaluation - Result from evaluateConversation
 * @param rapidExchange - Whether rapid exchange was detected
 * @param aggressorUserId - User who appears to be escalating (optional)
 * @param aggressorSide - Side of the aggressor (optional)
 * @returns Intervention decision with level, message, and target
 */
export function selectInterventionLevel(
  sessionId: string,
  evaluation: EvaluationResult,
  rapidExchange: boolean,
  aggressorUserId?: string,
  aggressorSide?: "left" | "right"
): InterventionDecision {
  // If evaluation says no intervention needed, passive observation
  if (!evaluation.shouldIntervene) {
    return {
      level: "passive_observation",
      reason: "Conversation proceeding normally",
    };
  }

  // Get warning count for aggressor (if identified)
  const userWarnings = aggressorUserId
    ? getUserWarnings(sessionId, aggressorUserId)
    : 0;

  // Level 4: MUTE - Repeated violations after warnings AND rapid exchange
  if (userWarnings >= MUTE_WARNING_THRESHOLD && rapidExchange && aggressorUserId) {
    return {
      level: "mute",
      targetUserId: aggressorUserId,
      targetSide: aggressorSide,
      message: "Due to repeated violations, you have been temporarily muted. Please take a moment to reflect on the conversation guidelines.",
      reason: `Repeated violations (${userWarnings} warnings) with rapid exchange detected`,
    };
  }

  // Level 3: ACTIVE INTERVENTION - Clear escalation with rapid exchange
  if (rapidExchange && evaluation.shouldIntervene) {
    return {
      level: "active_intervention",
      message: evaluation.message || "Let's pause and refocus the conversation on productive dialogue.",
      reason: "Rapid exchange with escalation detected, active intervention required",
    };
  }

  // Level 2: VERBAL WARNING - First/second offense, no rapid exchange
  // Record the warning for future escalation decisions
  if (aggressorUserId) {
    recordWarning(sessionId, aggressorUserId);
  }

  return {
    level: "verbal_warning",
    targetUserId: aggressorUserId,
    targetSide: aggressorSide,
    message: evaluation.message || "A reminder to keep the conversation respectful and focused.",
    reason: `Warning issued (${userWarnings + 1} total for this user)`,
  };
}
