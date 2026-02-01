# Phase 5: Fact-Checking - Research

**Researched:** 2026-02-01
**Domain:** Claim detection, web search verification, background processing
**Confidence:** HIGH

## Summary

Fact-checking in a real-time conversation context requires three core capabilities: (1) detecting factual claims within user messages, (2) verifying those claims via web search, and (3) surfacing results at natural conversation pauses without blocking the message flow. The existing codebase already demonstrates patterns for background processing (async introduction generation) and conversation analysis (heated exchange detection), which can be extended for fact-checking.

The recommended approach uses LLM-based claim extraction with structured output (Zod schema) to identify verifiable statements, Tavily Search for web verification (optimized for LLM/RAG use cases with source URLs included), and a pending queue that releases fact-checks during detected conversation pauses.

**Primary recommendation:** Create a fact-checking sub-agent using `@langchain/tavily` TavilySearch tool, with claims queued for verification and results surfaced when message velocity drops below threshold.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @langchain/tavily | ^0.1.5 | Web search for fact verification | Built for LLM/RAG, returns structured results with source URLs, LangChain integration |
| @langchain/core | ^1.1.18 | Tool definitions, structured output | Already in project, Zod schema support |
| @langchain/anthropic | ^1.3.13 | Claim extraction LLM | Already in project, supports structured output via tool_use |
| zod | ^4.3.6 | Schema definition for claims/results | Already in project, generates JSON schema for LLM structured output |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (existing) MemorySaver | from @langchain/langgraph | State persistence | Already used by supervisor for conversation state |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Tavily | SerpAPI | SerpAPI requires more parsing, not LLM-optimized, higher latency |
| Tavily | Anthropic web_search tool | Anthropic's server tool is newer but less control over source filtering |
| LLM claim detection | NLP rule-based | NLP misses context, LLM understands claim verifiability better |

**Installation:**
```bash
npm install @langchain/tavily
```

**Environment:**
```
TAVILY_API_KEY=tvly-xxxxx
```

## Architecture Patterns

### Recommended Project Structure
```
src/lib/
├── langgraph/
│   ├── factCheckAgent.ts      # Claim extraction + verification logic
│   ├── factCheckQueue.ts      # Pending fact-checks per session
│   └── factCheckTypes.ts      # Interfaces for claims, results, sources
├── session/
│   └── store.ts               # Extended with fact-check state (optional)
```

### Pattern 1: LLM Claim Extraction with Structured Output
**What:** Use Claude's tool_use/structured output to extract verifiable claims from messages
**When to use:** Every user message is analyzed for factual claims
**Example:**
```typescript
// Source: Anthropic Structured Output docs + existing moderatorAgent pattern
import { ChatAnthropic } from "@langchain/anthropic";
import { z } from "zod";

const ClaimSchema = z.object({
  claims: z.array(z.object({
    text: z.string().describe("The exact factual claim from the message"),
    topic: z.string().describe("Brief topic category for search optimization"),
    confidence: z.enum(["high", "medium", "low"]).describe("How verifiable this claim is"),
  })),
});

const claimExtractor = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0,
}).withStructuredOutput(ClaimSchema);

async function extractClaims(message: string): Promise<z.infer<typeof ClaimSchema>> {
  return claimExtractor.invoke([
    { role: "system", content: CLAIM_EXTRACTION_PROMPT },
    { role: "user", content: message },
  ]);
}
```

### Pattern 2: TavilySearch for Verification
**What:** Use @langchain/tavily to search web sources for claim verification
**When to use:** For each extracted claim that needs verification
**Example:**
```typescript
// Source: LangChain Tavily docs
import { TavilySearch } from "@langchain/tavily";

const searchTool = new TavilySearch({
  maxResults: 3,
  topic: "general",
  searchDepth: "basic", // 1 credit per search
  // includeRawContent: true, // Only if need full text
});

async function verifyClaim(claim: string, topic: string): Promise<VerificationResult> {
  const searchQuery = `${topic} ${claim}`;
  const results = await searchTool.invoke({ query: searchQuery });

  // Results contain: title, url, content (snippet), score
  // Parse and structure for fact-check display
  return parseVerificationResults(results, claim);
}
```

### Pattern 3: Background Queue with Pause Detection
**What:** Queue fact-checks and release them during conversation pauses
**When to use:** After claims are verified, before displaying to users
**Example:**
```typescript
// Source: Existing conversationMetrics.ts pattern
interface PendingFactCheck {
  claim: string;
  result: VerificationResult;
  claimMessageTimestamp: number;
  verifiedAt: number;
}

const pendingFactChecks: Map<string, PendingFactCheck[]> = new Map();

// Pause threshold: 3+ seconds since last message indicates natural pause
const PAUSE_THRESHOLD_MS = 3000;

function shouldReleaseFactChecks(
  lastMessageTimestamp: number,
  currentTime: number = Date.now()
): boolean {
  return (currentTime - lastMessageTimestamp) >= PAUSE_THRESHOLD_MS;
}

// Called in stream route after message processing
function getAndClearPendingFactChecks(sessionId: string): PendingFactCheck[] {
  const pending = pendingFactChecks.get(sessionId) || [];
  pendingFactChecks.delete(sessionId);
  return pending;
}
```

### Pattern 4: Non-Blocking Background Processing
**What:** Fire-and-forget async claim verification that doesn't block SSE response
**When to use:** When processing user messages in stream route
**Example:**
```typescript
// Source: Existing pattern in store.ts generateAndStoreIntroduction
// Fire-and-forget: don't await, store results in queue for later retrieval
void processClaimsInBackground(sessionId, message).catch(console.error);

// Meanwhile, SSE stream continues normally
// Fact-checks are retrieved on NEXT message or after pause
```

### Anti-Patterns to Avoid
- **Immediate fact-check display:** Interrupts conversation flow, feels intrusive. Always queue and wait for pause.
- **Blocking LLM calls in SSE handler:** Will cause timeouts. Use fire-and-forget with state storage.
- **Uncited fact-checks:** NEVER present verification without source URLs. If search fails, don't show result.
- **Over-checking:** Not every statement is a verifiable claim. Filter to high-confidence claims only.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Web search | Custom fetch + HTML parsing | TavilySearch | Optimized for LLM, pre-cleaned content, source URLs included |
| Claim detection | Regex/keyword matching | LLM with structured output | Context matters - "I think the sky is blue" vs "Scientists proved X" |
| JSON schema | Manual JSON writing | Zod schema | Type-safe, generates JSON schema, validates response |
| Source formatting | String concatenation | Structured FactCheckSource type | Consistent URL/title handling, easy to render in UI |

**Key insight:** The complexity is in the orchestration (when to check, when to display), not the individual operations. Use existing tools for search/extraction and focus engineering effort on timing logic.

## Common Pitfalls

### Pitfall 1: Blocking SSE Stream During Verification
**What goes wrong:** Fact-check LLM call takes 2-5 seconds, SSE times out or feels laggy
**Why it happens:** Await-ing verification before returning from POST handler
**How to avoid:** Fire-and-forget pattern - start verification async, store in queue, retrieve later
**Warning signs:** User messages take 5+ seconds to appear, timeout errors in logs

### Pitfall 2: Displaying Fact-Checks Mid-Sentence
**What goes wrong:** User is typing, fact-check appears, disrupts their thought
**Why it happens:** Releasing fact-checks immediately when verification completes
**How to avoid:** Queue all fact-checks, release only during detected conversation pauses (3+ second gap)
**Warning signs:** Users complain about interruptions, fact-checks feel intrusive

### Pitfall 3: Fact-Checks Without Sources
**What goes wrong:** "This claim is FALSE" with no attribution, reduces trust
**Why it happens:** Verification failed but result still displayed, or sources not extracted from Tavily response
**How to avoid:** NEVER display fact-check without at least one source URL. If search returns no results, silently drop the fact-check.
**Warning signs:** Fact-checks appearing without clickable source links

### Pitfall 4: Over-Extraction of Claims
**What goes wrong:** Every sentence triggers verification, expensive and noisy
**Why it happens:** Claim extraction prompt too aggressive, low confidence threshold
**How to avoid:** Only extract claims marked as "high" or "medium" confidence verifiable statements. Opinions, questions, and hedged statements are not claims.
**Warning signs:** More than 1-2 claims per message on average, opinion statements being "verified"

### Pitfall 5: Stale Fact-Checks
**What goes wrong:** Fact-check about claim from 10 messages ago appears, context lost
**Why it happens:** Long verification time, no expiry on pending queue
**How to avoid:** Expire pending fact-checks after ~60 seconds or 5 messages, whichever comes first
**Warning signs:** Fact-checks reference claims that users forgot about

## Code Examples

Verified patterns from official sources:

### Claim Extraction Prompt (Few-Shot)
```typescript
// Source: AFaCTA research + Anthropic structured output best practices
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

Extract only claims with confidence "high" or "medium". Return empty array if no verifiable claims.`;
```

### Tavily Search Integration
```typescript
// Source: @langchain/tavily docs + Tavily API reference
import { TavilySearch } from "@langchain/tavily";

const tavilyTool = new TavilySearch({
  maxResults: 3,           // Keep it focused
  topic: "general",        // or "news" for recent events
  searchDepth: "basic",    // 1 credit, sufficient for fact-checks
});

interface VerificationSource {
  title: string;
  url: string;
  snippet: string;
  relevanceScore: number;
}

interface VerificationResult {
  claim: string;
  verdict: "supported" | "refuted" | "inconclusive";
  summary: string;
  sources: VerificationSource[];
}

async function verifyClaim(claim: string): Promise<VerificationResult | null> {
  try {
    const rawResults = await tavilyTool.invoke({ query: claim });
    const parsed = JSON.parse(rawResults);

    // Tavily returns: results[].{title, url, content, score}
    if (!parsed.results || parsed.results.length === 0) {
      return null; // No sources = no fact-check displayed
    }

    const sources: VerificationSource[] = parsed.results.map((r: any) => ({
      title: r.title,
      url: r.url,
      snippet: r.content,
      relevanceScore: r.score,
    }));

    // Use LLM to synthesize verdict from sources
    const verdict = await synthesizeVerdict(claim, sources);

    return { claim, ...verdict, sources };
  } catch (error) {
    console.error("Tavily search failed:", error);
    return null; // Silent failure, no fact-check displayed
  }
}
```

### Conversation Pause Detection
```typescript
// Source: Existing conversationMetrics.ts pattern + turn-taking research
const PAUSE_THRESHOLD_MS = 3000; // 3 seconds = natural pause in text chat

interface SessionFactCheckState {
  pendingFactChecks: PendingFactCheck[];
  lastMessageTimestamp: number;
}

const factCheckStates: Map<string, SessionFactCheckState> = new Map();

function updateLastMessageTime(sessionId: string): void {
  const state = factCheckStates.get(sessionId) || {
    pendingFactChecks: [],
    lastMessageTimestamp: 0
  };
  state.lastMessageTimestamp = Date.now();
  factCheckStates.set(sessionId, state);
}

function checkForPauseAndRelease(sessionId: string): PendingFactCheck[] {
  const state = factCheckStates.get(sessionId);
  if (!state) return [];

  const timeSinceLastMessage = Date.now() - state.lastMessageTimestamp;
  if (timeSinceLastMessage < PAUSE_THRESHOLD_MS) {
    return []; // Still actively chatting
  }

  // Natural pause detected, release pending fact-checks
  const toRelease = [...state.pendingFactChecks];
  state.pendingFactChecks = [];
  return toRelease;
}
```

### SSE Event Format for Fact-Checks
```typescript
// Source: Existing stream/route.ts event patterns
interface FactCheckEvent {
  type: "fact_check";
  claim: string;
  verdict: "supported" | "refuted" | "inconclusive";
  summary: string;
  sources: Array<{
    title: string;
    url: string;
  }>;
  timestamp: number;
}

function sendFactCheckEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  factCheck: VerificationResult
): void {
  const event: FactCheckEvent = {
    type: "fact_check",
    claim: factCheck.claim,
    verdict: factCheck.verdict,
    summary: factCheck.summary,
    sources: factCheck.sources.map(s => ({ title: s.title, url: s.url })),
    timestamp: Date.now(),
  };
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| TavilySearchResults (deprecated) | TavilySearch | 2025 | Use @langchain/tavily package, not @langchain/community |
| Manual JSON prompting | Structured Output / withStructuredOutput | 2025 | Guaranteed schema compliance, Zod integration |
| Phrase endpointing (VAD) | Semantic/LLM-based turn detection | 2025-2026 | Better pause detection, but overkill for text chat |

**Deprecated/outdated:**
- `@langchain/community` TavilySearchResults: Deprecated, use `@langchain/tavily` TavilySearch instead
- Manual JSON output parsing: Use `withStructuredOutput()` for type-safe extraction

## Open Questions

Things that couldn't be fully resolved:

1. **Tavily Response Structure in LangChain**
   - What we know: Tavily API returns `results[]` with `title`, `url`, `content`, `score`
   - What's unclear: Exact format when TavilySearch.invoke() returns string - may need JSON.parse
   - Recommendation: Test with actual API call, add error handling for parse failures

2. **Optimal Pause Threshold**
   - What we know: VAD uses 500ms-2400ms for voice, text chat is slower
   - What's unclear: Ideal threshold for this use case (3 seconds is hypothesis)
   - Recommendation: Start with 3000ms, make configurable, tune based on user testing

3. **Credit Usage at Scale**
   - What we know: Basic search = 1 credit, Advanced = 2 credits, free tier has limits
   - What's unclear: How many claims per typical conversation, cost projection
   - Recommendation: Start with basic depth, monitor usage, add rate limiting if needed

## Sources

### Primary (HIGH confidence)
- [Tavily API Reference](https://docs.tavily.com/documentation/api-reference/endpoint/search) - Request/response format, pricing
- [LangChain Tavily Integration](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search) - TypeScript usage, configuration
- [Anthropic Structured Outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) - Zod schema, tool_use for extraction
- [LangGraph Workflows and Agents](https://docs.langchain.com/oss/javascript/langgraph/workflows-agents) - Tool binding, ToolNode pattern

### Secondary (MEDIUM confidence)
- [Tavily Main Site](https://www.tavily.com/) - Product positioning, LLM optimization claims
- [Turn-Taking Guide](https://www.tavus.io/post/ai-turn-taking) - Pause detection research, timing considerations
- [LLM Structured Output Best Practices](https://agenta.ai/blog/the-guide-to-structured-outputs-and-function-calling-with-llms) - Schema design patterns

### Tertiary (LOW confidence - needs validation)
- [AFaCTA Paper](https://arxiv.org/html/2402.11073v3) - Claim detection methodology (academic, may not translate directly)
- [LangGraph Parallel Execution](https://medium.com/fundamentals-of-artificial-intelligence/parallel-execution-agent-pattern-in-langgraph-3ac55aa6c69e) - Fan-out pattern (blog post, verify with docs)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Tavily is well-documented, already using LangChain
- Architecture: HIGH - Patterns match existing codebase (moderatorAgent, conversationMetrics)
- Pitfalls: MEDIUM - Based on general async/real-time patterns, specific to this context
- Pause detection: MEDIUM - Voice research may not apply 1:1 to text chat

**Research date:** 2026-02-01
**Valid until:** 30 days (stable domain, Tavily API unlikely to change rapidly)
