import { ChatAnthropic } from "@langchain/anthropic";
import { SystemMessage, HumanMessage, BaseMessage } from "@langchain/core/messages";

/**
 * Result of evaluating a conversation for potential moderator intervention
 */
export interface EvaluationResult {
  shouldIntervene: boolean;
  message?: string;
  reason?: string;
}

// Direct ChatAnthropic instance for moderator functions
// Using same model as supervisor for consistency
const moderatorModel = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.6,
});

/**
 * Generate a moderator introduction for a session.
 * Uses direct LLM invocation to avoid polluting conversation state.
 *
 * @param sessionId - The session identifier
 * @param topics - Array of discussion topics (can be empty)
 * @returns Generated introduction text (2-3 sentences)
 */
export async function generateModeratorIntroduction(
  sessionId: string,
  topics: string[]
): Promise<string> {
  const topicsText = topics.length > 0 ? topics.join(", ") : null;

  const systemPrompt = `You are an AI conversation moderator. Generate a brief introduction (2-3 sentences) for the start of a moderated discussion.

Your introduction should:
1. Establish your role as a neutral facilitator
2. Set expectations for respectful dialogue
3. Reference the discussion topics if provided

Keep the tone professional but welcoming. Do not use emojis.`;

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
