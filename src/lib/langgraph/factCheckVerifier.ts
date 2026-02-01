import { tavily } from "@tavily/core";
import { ChatAnthropic } from "@langchain/anthropic";
import { z } from "zod";
import { VerificationResult, VerificationSource } from "./factCheckTypes";

// Initialize Tavily client (uses TAVILY_API_KEY env var)
const tavilyClient = tavily();

// Schema for verdict synthesis
const VerdictSchema = z.object({
  verdict: z
    .enum(["supported", "refuted", "inconclusive"])
    .describe("Whether the claim is supported, refuted, or inconclusive based on sources"),
  summary: z
    .string()
    .describe("Brief summary (1-2 sentences) explaining the verdict"),
});

// Direct ChatAnthropic instance for verdict synthesis
const verdictSynthesizer = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0, // Deterministic synthesis
}).withStructuredOutput(VerdictSchema);

const VERDICT_SYNTHESIS_PROMPT = `You are synthesizing a fact-check verdict based on search results.

Given a claim and search results, determine:
1. Whether the claim is SUPPORTED (evidence confirms it), REFUTED (evidence contradicts it), or INCONCLUSIVE (mixed/insufficient evidence)
2. A brief summary explaining why

Be conservative - only mark as supported/refuted if evidence is clear. Use inconclusive for ambiguous cases.`;

/**
 * Synthesize a verdict from search results using LLM analysis.
 */
async function synthesizeVerdict(
  claim: string,
  sources: VerificationSource[]
): Promise<{ verdict: "supported" | "refuted" | "inconclusive"; summary: string }> {
  const sourcesText = sources
    .map((s, i) => `Source ${i + 1}: ${s.title}\n${s.snippet}`)
    .join("\n\n");

  const result = await verdictSynthesizer.invoke([
    { role: "system", content: VERDICT_SYNTHESIS_PROMPT },
    {
      role: "user",
      content: `Claim: "${claim}"\n\nSearch Results:\n${sourcesText}`,
    },
  ]);

  return result;
}

/**
 * Verify a claim against web sources using Tavily search.
 * Returns null if no sources found or on error (never shows unsourced fact-check).
 *
 * @param claim - The factual claim to verify
 * @returns VerificationResult with verdict and sources, or null if verification fails
 */
export async function verifyClaim(
  claim: string
): Promise<VerificationResult | null> {
  try {
    // Search Tavily for information about the claim
    const response = await tavilyClient.search(claim, {
      maxResults: 3,
      topic: "general",
      searchDepth: "basic", // 1 credit per search
    });

    // Check if we got results
    if (!response.results || response.results.length === 0) {
      // No sources = no fact-check displayed (enforcing source attribution)
      return null;
    }

    // Map Tavily results to VerificationSource format
    const sources: VerificationSource[] = response.results.map((result) => ({
      title: result.title || "Untitled",
      url: result.url,
      snippet: result.content || "",
      relevanceScore: result.score || 0,
    }));

    // Use LLM to synthesize verdict from sources
    const { verdict, summary } = await synthesizeVerdict(claim, sources);

    return {
      claim,
      verdict,
      summary,
      sources,
      verifiedAt: Date.now(),
    };
  } catch (error) {
    // Silent failure - don't block conversation for fact-checking errors
    console.error("Claim verification failed:", error);
    return null;
  }
}
