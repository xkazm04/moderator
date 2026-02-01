import { TavilySearch } from "@langchain/tavily";
import type { ResearchResult } from "./types";

// Tavily search tool configuration
const createTavilyTool = () => {
  if (!process.env.TAVILY_API_KEY) {
    console.warn("TAVILY_API_KEY not set - research will be skipped");
    return null;
  }
  return new TavilySearch({
    maxResults: 3,
    topic: "general",
  });
};

/**
 * Research a single topic using Tavily search
 */
export async function researchTopic(topic: string): Promise<ResearchResult | null> {
  const tool = createTavilyTool();
  if (!tool) return null;

  try {
    const query = `background information and key facts about: ${topic}`;
    const results = await tool.invoke({ query });

    // Parse Tavily response (it returns a string that we need to parse)
    const parsed = typeof results === "string" ? JSON.parse(results) : results;

    // Extract key facts from results (limit to 5)
    const keyFacts: string[] = [];
    if (parsed.answer) {
      // Split answer into sentences, take first 5 meaningful ones
      const sentences = parsed.answer.split(/[.!?]+/).filter((s: string) => s.trim().length > 20);
      keyFacts.push(...sentences.slice(0, 5).map((s: string) => s.trim()));
    }

    // Extract sources
    const sources = (parsed.results || []).slice(0, 3).map((r: { title?: string; url?: string }) => ({
      title: r.title || "Unknown",
      url: r.url || "",
    }));

    return {
      topic,
      summary: parsed.answer || `Research on ${topic}`,
      keyFacts,
      sources,
      timestamp: Date.now(),
    };
  } catch (error) {
    console.error(`Failed to research topic "${topic}":`, error);
    return null;
  }
}

/**
 * Research multiple topics with timeout
 * @param topics Array of topics to research
 * @param timeoutMs Maximum time to wait (default 15s)
 */
export async function researchTopics(
  topics: string[],
  timeoutMs: number = 15000
): Promise<ResearchResult[]> {
  if (!topics.length) return [];

  // Create abort controller for timeout
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Research topics in parallel
    const promises = topics.map((topic) => researchTopic(topic));
    const results = await Promise.all(promises);

    // Filter out nulls (failed research)
    return results.filter((r): r is ResearchResult => r !== null);
  } finally {
    clearTimeout(timeout);
  }
}
