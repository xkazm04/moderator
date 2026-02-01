import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { getGeminiClient, GEMINI_MODEL, googleSearchTool, extractSources } from "../gemini/client";
import type { ResearchResult } from "./types";

// Schema for structured research output
const ResearchSchema = z.object({
  summary: z
    .string()
    .describe("A 2-3 sentence summary of the topic based on search results"),
  keyFacts: z
    .array(z.string())
    .describe("5 key facts or important points about the topic"),
});

/**
 * Research a single topic using Gemini with Google Search grounding
 */
export async function researchTopic(topic: string): Promise<ResearchResult | null> {
  const client = getGeminiClient();
  if (!client) return null;

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Research this topic for a moderated discussion: "${topic}"

Provide background information that would help a moderator understand the topic and guide a productive conversation. Focus on:
- Key facts and context
- Different perspectives on the topic
- Common points of contention`,
      config: {
        tools: [googleSearchTool],
        responseMimeType: "application/json",
        responseSchema: zodToJsonSchema(ResearchSchema) as object,
      },
    });

    // Extract sources from grounding metadata
    const rawSources = extractSources(response);

    // Parse structured response
    const parsed = ResearchSchema.parse(JSON.parse(response.text || "{}"));

    return {
      topic,
      summary: parsed.summary,
      keyFacts: parsed.keyFacts.slice(0, 5), // Limit to 5
      sources: rawSources.slice(0, 3), // Limit to 3 sources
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
