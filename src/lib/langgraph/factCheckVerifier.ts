import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { getGeminiClient, GEMINI_MODEL, googleSearchTool, extractSources } from "../gemini/client";
import { VerificationResult, VerificationSource } from "./factCheckTypes";

// Schema for Gemini structured output
const VerdictSchema = z.object({
  verdict: z
    .enum(["supported", "refuted", "inconclusive"])
    .describe("Whether the claim is supported, refuted, or inconclusive based on search results"),
  summary: z
    .string()
    .describe("Brief summary (1-2 sentences) explaining the verdict with key evidence"),
});

/**
 * Verify a claim using Gemini with Google Search grounding.
 * Returns null if no sources found or on error (never shows unsourced fact-check).
 *
 * @param claim - The factual claim to verify
 * @returns VerificationResult with verdict and sources, or null if verification fails
 */
export async function verifyClaim(
  claim: string
): Promise<VerificationResult | null> {
  const client = getGeminiClient();
  if (!client) return null;

  try {
    // Single API call: Gemini searches the web and synthesizes verdict
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Verify this factual claim using web search: "${claim}"

Determine if the claim is SUPPORTED (evidence confirms it), REFUTED (evidence contradicts it), or INCONCLUSIVE (mixed/insufficient evidence).
Be conservative - only mark as supported/refuted if evidence is clear.`,
      config: {
        tools: [googleSearchTool],
        responseMimeType: "application/json",
        responseSchema: zodToJsonSchema(VerdictSchema) as object,
      },
    });

    // Extract sources from grounding metadata
    const rawSources = extractSources(response);

    // Require at least one source for attribution
    if (rawSources.length === 0) {
      return null;
    }

    // Map to VerificationSource format
    const sources: VerificationSource[] = rawSources.map((s) => ({
      title: s.title,
      url: s.url,
      snippet: "", // Gemini doesn't provide snippets in groundingChunks
      relevanceScore: 1, // No relevance score from Gemini
    }));

    // Parse structured response
    const parsed = VerdictSchema.parse(JSON.parse(response.text || "{}"));

    return {
      claim,
      verdict: parsed.verdict,
      summary: parsed.summary,
      sources,
      verifiedAt: Date.now(),
    };
  } catch (error) {
    // Silent failure - don't block conversation for fact-checking errors
    console.error("Claim verification failed:", error);
    return null;
  }
}
