import { GoogleGenAI } from "@google/genai";

// Initialize Gemini client with API key from environment
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.warn("GOOGLE_API_KEY not set - Gemini features disabled");
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

// Model to use for all Gemini operations
export const GEMINI_MODEL = "gemini-3-flash-preview";

// Google Search grounding tool configuration
export const googleSearchTool = {
  googleSearch: {},
};

/**
 * Extract sources from Gemini's grounding metadata.
 * Returns array of { title, url } from groundingChunks.
 */
export function extractSources(
  response: { candidates?: Array<{ groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }> }
): Array<{ title: string; url: string }> {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!chunks) return [];

  return chunks
    .filter((chunk) => chunk.web?.uri)
    .map((chunk) => ({
      title: chunk.web?.title || "Source",
      url: chunk.web!.uri!,
    }));
}
