---
phase: 05-fact-checking
plan: 01
subsystem: ai-fact-checking
tags: [claim-extraction, structured-output, zod, langgraph]
completed: 2026-02-01
duration: 3 min

dependency_graph:
  requires: []
  provides: [fact-check-types, claim-extractor]
  affects: [05-02, 05-03]

tech_stack:
  added: []
  patterns: [structured-output-with-zod, silent-failure]

key_files:
  created:
    - src/lib/langgraph/factCheckTypes.ts
    - src/lib/langgraph/claimExtractor.ts
  modified: []

decisions:
  - id: claim-confidence-filter
    choice: "Only extract high/medium confidence claims, skip low"
    reason: "Avoid over-checking opinions and hedged statements"

metrics:
  tasks_completed: 2
  tasks_total: 2
---

# Phase 05 Plan 01: Claim Extraction Foundation Summary

LLM-based claim extraction with Zod structured output for identifying verifiable factual statements.

## What Was Built

### Task 1: Type Definitions
Created comprehensive types for the fact-checking system:
- `Claim`: Extracted factual claim with text, topic, confidence, timestamp
- `VerificationSource`: Web search result with title, URL, snippet, relevance
- `VerificationResult`: Verdict (supported/refuted/inconclusive) with sources
- `PendingFactCheck`: Queued fact-check awaiting release
- `FactCheckEvent`: SSE event format for client communication

### Task 2: Claim Extractor
Created LLM-powered claim extraction using Claude with structured output:
- `ClaimSchema` with Zod for guaranteed schema compliance
- Few-shot `CLAIM_EXTRACTION_PROMPT` with examples
- `extractClaims(message, timestamp)` returns Claim[] or empty array on error
- Temperature 0 for deterministic extraction
- Silent failure pattern (returns empty array, never blocks conversation)

## Key Implementation Details

```typescript
// Claim extraction with structured output
const claimExtractor = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0,
}).withStructuredOutput(ClaimSchema);

// Extract claims, filtering to high/medium confidence
const claims = await extractClaims(message, timestamp);
```

## Decisions Made

1. **Confidence filtering**: Only extract high/medium confidence claims to avoid over-checking opinions
2. **Silent failure**: Return empty array on error rather than throwing (resilient conversation flow)
3. **Same model as moderator**: Use claude-sonnet-4-20250514 for consistency

## Deviations from Plan

None - plan executed exactly as written.

## Verification Results

- Both files compile without TypeScript errors
- All 5 interfaces exported from factCheckTypes.ts
- extractClaims and ClaimSchema exported from claimExtractor.ts

## Files Changed

| File | Change Type | Lines |
|------|-------------|-------|
| src/lib/langgraph/factCheckTypes.ts | Created | 80 |
| src/lib/langgraph/claimExtractor.ts | Created | 92 |

## Next Steps

- Plan 05-02: Tavily-powered verification and queue
- Plan 05-03: Integration into stream API and UI
