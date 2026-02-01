/**
 * Type definitions for the fact-checking system.
 * Used across claim extraction, verification, queuing, and UI display.
 */

/**
 * A factual claim extracted from a user message that can be verified.
 */
export interface Claim {
  /** The exact factual claim text from the message */
  text: string;
  /** Brief topic category for search optimization */
  topic: string;
  /** How verifiable this claim is */
  confidence: "high" | "medium" | "low";
  /** When the claim was made (timestamp of original message) */
  messageTimestamp: number;
}

/**
 * A source used to verify a claim, from web search results.
 */
export interface VerificationSource {
  /** Title of the source page/article */
  title: string;
  /** URL to the source */
  url: string;
  /** Relevant snippet from the source */
  snippet: string;
  /** Relevance score from search (0-1) */
  relevanceScore: number;
}

/**
 * Result of verifying a claim against web sources.
 */
export interface VerificationResult {
  /** The claim that was verified */
  claim: string;
  /** Whether the claim is supported, refuted, or inconclusive */
  verdict: "supported" | "refuted" | "inconclusive";
  /** Brief summary explaining the verdict */
  summary: string;
  /** Sources used to verify the claim */
  sources: VerificationSource[];
  /** When verification completed */
  verifiedAt: number;
}

/**
 * A fact-check waiting to be released during a conversation pause.
 */
export interface PendingFactCheck {
  /** The original claim text */
  claim: string;
  /** Verification result with verdict and sources */
  result: VerificationResult;
  /** Timestamp of the message containing the claim */
  claimMessageTimestamp: number;
  /** When this fact-check was queued */
  queuedAt: number;
}

/**
 * SSE event format for sending fact-check results to the client.
 */
export interface FactCheckEvent {
  /** Event type identifier */
  type: "fact_check";
  /** The claim that was checked */
  claim: string;
  /** Verdict on the claim */
  verdict: "supported" | "refuted" | "inconclusive";
  /** Summary explaining the finding */
  summary: string;
  /** Sources with title and URL for display */
  sources: Array<{ title: string; url: string }>;
  /** When this event was created */
  timestamp: number;
}
