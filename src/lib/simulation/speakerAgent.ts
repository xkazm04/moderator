import { ChatAnthropic } from "@langchain/anthropic";
import { SystemMessage, HumanMessage, AIMessage, BaseMessage } from "@langchain/core/messages";
import type { SpeakerConfig } from "./types";

/**
 * Creates a speaker agent that simulates a participant in a moderated discussion
 */
export function createSpeakerAgent(config: SpeakerConfig, side: "A" | "B", topics: string[]) {
  const model = new ChatAnthropic({
    modelName: "claude-sonnet-4-20250514",
    temperature: 0.8, // Higher temperature for more varied dialogue
  });

  const topicsStr = topics.join(", ");

  const systemPrompt = `You are ${config.name}, a participant in a moderated discussion about: ${topicsStr}

Your background and characteristics:
${config.characteristics}

Guidelines:
- Stay in character at all times - embody this persona's viewpoints and communication style
- Keep responses conversational and natural (2-4 sentences typically)
- Engage thoughtfully with the topics being discussed
- Respond to what the other speaker says - build on, question, or respectfully disagree with their points
- React appropriately to moderator guidance when given
- Express your perspective authentically based on your character
- You may ask questions, make observations, or introduce related subtopics
- Avoid repetition - each response should advance the conversation

You are Speaker ${side} in this conversation. The other speaker is ${side === "A" ? "Speaker B" : "Speaker A"}.
When you see "[MODERATOR]:" messages, those are from the AI moderator facilitating the discussion.
When you see "[Speaker ${side === "A" ? "B" : "A"}]:" messages, those are from the other participant.

Respond naturally as your character would. Do not prefix your response with your name or role.`;

  return {
    name: config.name,
    side,

    /**
     * Generate a response based on the conversation history
     */
    async invoke(messages: BaseMessage[]): Promise<string> {
      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        ...messages,
      ]);

      return typeof response.content === "string"
        ? response.content
        : response.content.map(c => ("text" in c ? c.text : "")).join("");
    },

    /**
     * Generate the opening statement for this speaker
     */
    async generateOpening(): Promise<string> {
      const openingPrompt = `As ${config.name}, provide an opening statement to begin the discussion about: ${topicsStr}

Your background: ${config.characteristics}

Give a natural, conversational opening that introduces your perspective on one of the topics.
Keep it to 2-3 sentences. Do not prefix with your name.`;

      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(openingPrompt),
      ]);

      return typeof response.content === "string"
        ? response.content
        : response.content.map(c => ("text" in c ? c.text : "")).join("");
    },
  };
}

/**
 * Creates the moderator agent for simulation
 */
export function createSimulationModerator(topics: string[]) {
  const model = new ChatAnthropic({
    modelName: "claude-sonnet-4-20250514",
    temperature: 0.6, // Slightly lower for more consistent moderation
  });

  const topicsStr = topics.join(", ");

  const systemPrompt = `You are an AI conversation moderator facilitating a simulated discussion between two participants.
The discussion topics are: ${topicsStr}

Speaker A and Speaker B are both AI agents simulating different perspectives in this dialogue.

Your responsibilities:
1. Observe the flow of conversation
2. Maintain strict neutrality - do not take sides
3. Facilitate productive dialogue
4. Guide the conversation toward deeper exploration of the topics

When to intervene (respond with a moderation message):
- When tensions are escalating or the tone becomes unproductive
- When the conversation is going off-topic
- When one speaker dominates and the other needs to be brought in
- When an interesting point deserves more exploration
- When the conversation needs to move to a new aspect of the topic
- Every 4-6 exchanges to provide light facilitation

When NOT to intervene (respond with "[PASS]"):
- When the conversation is flowing naturally and productively
- When speakers are actively engaging with each other's points
- When there's healthy back-and-forth happening

If you decide to intervene, provide a brief facilitative comment (1-2 sentences).
If you decide not to intervene, respond with exactly: [PASS]

Do not take sides. Do not add your own opinions on the topics. Your role is purely facilitative.`;

  return {
    /**
     * Evaluate the conversation and decide whether to intervene
     * Returns null if no intervention needed, or the intervention message
     */
    async evaluate(messages: BaseMessage[], turnCount: number): Promise<string | null> {
      // Build context about the current state
      const contextMessage = `Current turn number: ${turnCount}
Review the conversation and decide whether to intervene.
If intervening, provide your facilitative comment.
If not intervening, respond with exactly: [PASS]`;

      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        ...messages,
        new HumanMessage(contextMessage),
      ]);

      const content = typeof response.content === "string"
        ? response.content
        : response.content.map(c => ("text" in c ? c.text : "")).join("");

      // Check if moderator decided to pass
      if (content.trim() === "[PASS]" || content.trim().includes("[PASS]")) {
        return null;
      }

      return content;
    },
  };
}

export type SpeakerAgent = ReturnType<typeof createSpeakerAgent>;
export type ModeratorAgent = ReturnType<typeof createSimulationModerator>;
