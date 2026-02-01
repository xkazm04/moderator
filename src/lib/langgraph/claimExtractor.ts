import { ChatAnthropic } from "@langchain/anthropic";
import { z } from "zod";
import { Claim } from "./factCheckTypes";

/**
 * Zod schema for LLM structured output of extracted claims.
 * Used with withStructuredOutput for guaranteed schema compliance.
 */
export const ClaimSchema = z.object({
  claims: z.array(
    z.object({
      text: z
        .string()
        .describe("The exact factual claim from the message"),
      topic: z
        .string()
        .describe("Brief topic category for search optimization"),
      confidence: z
        .enum(["high", "medium", "low"])
        .describe("How verifiable this claim is"),
    })
  ),
});

/**
 * Prompt for claim extraction with few-shot examples.
 * Designed to identify verifiable statements while filtering opinions/questions.
 */
const CLAIM_EXTRACTION_PROMPT = `You are a fact-checking assistant. Your job is to identify factual claims in conversation messages that can be objectively verified as true or false.

A factual claim is a statement that:
- Asserts something about the real world that can be checked
- Is NOT an opinion, question, or hypothetical
- Is NOT hedged with "I think", "maybe", "probably"

Examples:
User: "The Eiffel Tower is 330 meters tall"
Claims: [{ text: "The Eiffel Tower is 330 meters tall", topic: "Eiffel Tower height", confidence: "high" }]

User: "I think climate change might be affecting weather patterns"
Claims: [] (hedged opinion, not verifiable claim)

User: "The company's revenue was $5 billion last year"
Claims: [{ text: "The company's revenue was $5 billion last year", topic: "company revenue", confidence: "medium" }]

User: "That's a terrible idea"
Claims: [] (opinion, not factual claim)

User: "Studies show that 80% of people prefer remote work"
Claims: [{ text: "80% of people prefer remote work", topic: "remote work preferences", confidence: "medium" }]

User: "What if we tried a different approach?"
Claims: [] (question, not claim)

Extract only claims with confidence "high" or "medium". Return empty array if no verifiable claims.`;

// Direct ChatAnthropic instance for claim extraction
// Using same model as moderator for consistency
const claimExtractor = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0, // Deterministic extraction
}).withStructuredOutput(ClaimSchema);

/**
 * Extract verifiable factual claims from a message.
 * Uses LLM with structured output for guaranteed schema compliance.
 *
 * @param message - The user message to analyze
 * @param timestamp - Timestamp of the message for tracking
 * @returns Array of extracted claims (empty if none found or on error)
 */
export async function extractClaims(
  message: string,
  timestamp: number
): Promise<Claim[]> {
  try {
    const result = await claimExtractor.invoke([
      { role: "system", content: CLAIM_EXTRACTION_PROMPT },
      { role: "user", content: message },
    ]);

    // Add timestamp to each claim and return
    return result.claims.map((claim) => ({
      ...claim,
      messageTimestamp: timestamp,
    }));
  } catch (error) {
    // Silent failure - don't block conversation for fact-checking errors
    console.error("Claim extraction failed:", error);
    return [];
  }
}
