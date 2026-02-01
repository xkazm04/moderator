/**
 * Result of researching a single topic via Tavily
 */
export interface ResearchResult {
  topic: string;
  summary: string; // AI-generated summary (from Tavily includeAnswer)
  keyFacts: string[]; // Extracted key facts (3-5 bullets)
  sources: Array<{
    title: string;
    url: string;
  }>;
  timestamp: number;
}
