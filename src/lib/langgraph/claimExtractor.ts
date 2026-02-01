import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { getGeminiClient, GEMINI_MODEL } from "../gemini/client";
import { Claim } from "./factCheckTypes";

/**
 * Zod schema for LLM structured output of extracted claims.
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
 */
const CLAIM_EXTRACTION_PROMPT = `You are a fact-checking assistant. Extract factual claims from this message that can be objectively verified.

A factual claim is a statement that:
- Asserts something about the real world that can be checked
- Is NOT an opinion, question, or hypothetical
- Is NOT hedged with "I think", "maybe", "probably"

Examples:
"The Eiffel Tower is 330 meters tall" → Extract: { text: "The Eiffel Tower is 330 meters tall", topic: "Eiffel Tower height", confidence: "high" }
"I think climate change might be affecting weather" → Don't extract (hedged opinion)
"The company's revenue was $5 billion last year" → Extract: { text: "The company's revenue was $5 billion last year", topic: "company revenue", confidence: "medium" }
"That's a terrible idea" → Don't extract (opinion)
"Studies show that 80% of people prefer remote work" → Extract: { text: "80% of people prefer remote work", topic: "remote work preferences", confidence: "medium" }

Only extract claims with confidence "high" or "medium". Return empty claims array if no verifiable claims.`;

/**
 * Extract verifiable factual claims from a message using Gemini.
 *
 * @param message - The user message to analyze
 * @param timestamp - Timestamp of the message for tracking
 * @returns Array of extracted claims (empty if none found or on error)
 */
export async function extractClaims(
  message: string,
  timestamp: number
): Promise<Claim[]> {
  const client = getGeminiClient();
  if (!client) return [];

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: `${CLAIM_EXTRACTION_PROMPT}

Message to analyze:
"${message}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: zodToJsonSchema(ClaimSchema) as object,
      },
    });

    // Parse structured response
    const parsed = ClaimSchema.parse(JSON.parse(response.text || '{"claims":[]}'));

    // Filter to high/medium confidence and add timestamp
    return parsed.claims
      .filter((claim) => claim.confidence !== "low")
      .map((claim) => ({
        ...claim,
        messageTimestamp: timestamp,
      }));
  } catch (error) {
    console.error("Claim extraction failed:", error);
    return [];
  }
}
