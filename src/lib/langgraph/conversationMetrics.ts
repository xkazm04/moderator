import { BaseMessage } from "@langchain/core/messages";
import { evaluateConversation } from "./moderatorAgent";

/**
 * Message metadata for velocity analysis
 */
export interface MessageMeta {
  timestamp: number;
  side: string;
}

/**
 * Metrics from message velocity analysis
 */
export interface MessageMetrics {
  averageGapMs: number;
  recentVelocity: number; // Messages per minute in last N messages
  rapidExchangeDetected: boolean;
}

/**
 * Result of heated exchange detection
 */
export interface HeatedExchangeResult {
  isHeated: boolean;
  interventionMessage?: string;
}

// Threshold: >6 messages per minute = rapid exchange
const RAPID_EXCHANGE_THRESHOLD = 6;

/**
 * Analyze message velocity to detect rapid exchanges.
 * Should be called with user messages only (filter AI messages before calling).
 *
 * @param messages - Array of message metadata (timestamp, side)
 * @param windowSize - Number of recent messages to analyze (default: 5)
 * @returns Metrics including average gap, recent velocity, and rapid exchange flag
 */
export function analyzeMessageVelocity(
  messages: MessageMeta[],
  windowSize: number = 5
): MessageMetrics {
  if (messages.length < 2) {
    return { averageGapMs: 0, recentVelocity: 0, rapidExchangeDetected: false };
  }

  // Calculate gaps between consecutive messages
  const gaps: number[] = [];
  for (let i = 1; i < messages.length; i++) {
    gaps.push(messages[i].timestamp - messages[i - 1].timestamp);
  }

  const averageGapMs = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

  // Calculate recent velocity (last N messages)
  const recentMessages = messages.slice(-windowSize);
  if (recentMessages.length < 2) {
    return { averageGapMs, recentVelocity: 0, rapidExchangeDetected: false };
  }

  const timeSpanMs =
    recentMessages[recentMessages.length - 1].timestamp -
    recentMessages[0].timestamp;

  // Avoid division by zero
  if (timeSpanMs === 0) {
    return { averageGapMs, recentVelocity: 0, rapidExchangeDetected: false };
  }

  // Messages per minute
  const recentVelocity = (recentMessages.length / timeSpanMs) * 60000;

  const rapidExchangeDetected = recentVelocity > RAPID_EXCHANGE_THRESHOLD;

  return { averageGapMs, recentVelocity, rapidExchangeDetected };
}

/**
 * Detect heated exchanges by combining velocity analysis with LLM evaluation.
 * Uses velocity as a fast pre-filter, only invoking LLM when rapid exchange detected.
 *
 * @param messages - Full array of conversation messages (BaseMessage[])
 * @param turnCount - Current turn number in the conversation
 * @returns Whether exchange is heated and optional intervention message
 */
export async function detectHeatedExchange(
  messages: BaseMessage[],
  turnCount: number
): Promise<HeatedExchangeResult> {
  // Extract metadata from user messages only (filter out AI messages)
  const messagesWithMeta: MessageMeta[] = messages
    .filter((msg) => msg.additional_kwargs?.side) // Only user messages have side
    .map((msg) => ({
      timestamp: (msg.additional_kwargs?.timestamp as number) || Date.now(),
      side: msg.additional_kwargs?.side as string,
    }));

  // Fast pre-filter: Check message velocity
  const metrics = analyzeMessageVelocity(messagesWithMeta);

  // If no rapid exchange detected, conversation is fine
  if (!metrics.rapidExchangeDetected) {
    return { isHeated: false };
  }

  // Rapid exchange detected - use LLM to evaluate content
  const evaluation = await evaluateConversation(messages, turnCount);

  return {
    isHeated: evaluation.shouldIntervene,
    interventionMessage: evaluation.message,
  };
}
