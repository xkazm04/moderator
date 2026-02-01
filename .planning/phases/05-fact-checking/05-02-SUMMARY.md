---
phase: 05-fact-checking
plan: 02
subsystem: ai-fact-checking
tags: [tavily, web-search, verification, queue, pause-detection]
completed: 2026-02-01
duration: 4 min

dependency_graph:
  requires: []
  provides: [claim-verifier, fact-check-queue]
  affects: [05-03]

tech_stack:
  added:
    - "@tavily/core@^0.6.2"
  patterns: [verdict-synthesis, pause-detection, expiry-queue]

key_files:
  created:
    - src/lib/langgraph/factCheckVerifier.ts
    - src/lib/langgraph/factCheckQueue.ts
  modified:
    - package.json

decisions:
  - id: tavily-direct-api
    choice: "Use @tavily/core directly instead of @langchain/tavily"
    reason: "@langchain/tavily package not available, direct API provides same functionality"
  - id: pause-threshold
    choice: "3 seconds pause threshold for releasing fact-checks"
    reason: "Research suggests 3 seconds is natural pause in text chat"
  - id: fact-check-expiry
    choice: "60 seconds or 5 messages expiry"
    reason: "Prevent stale fact-checks about forgotten claims"

metrics:
  tasks_completed: 2
  tasks_total: 2
---

# Phase 05 Plan 02: Verification and Queue Summary

Tavily-powered web search verification with pause-based queue for natural fact-check surfacing.

## What Was Built

### Task 1: Claim Verifier
Created Tavily-powered verification with LLM verdict synthesis:
- `tavily()` client using TAVILY_API_KEY env var
- 3 results per search, basic depth (1 credit)
- `VerdictSchema` with Zod for structured verdict output
- `synthesizeVerdict()` uses LLM to analyze sources and determine verdict
- `verifyClaim(claim)` returns VerificationResult or null
- Returns null if no sources found (never shows unsourced fact-check)
- Silent failure on errors (resilient conversation flow)

### Task 2: Fact-Check Queue
Created session-based queue with pause detection and expiry:
- `PAUSE_THRESHOLD_MS = 3000` (3 seconds natural pause)
- `MAX_AGE_MS = 60000` (60 seconds expiry)
- `MAX_MESSAGES_SINCE_CLAIM = 5` (expire if conversation moved on)
- `updateLastMessageTime(sessionId)` tracks timing
- `addPendingFactCheck(sessionId, claim, result, timestamp)` queues verified claims
- `cleanupExpiredFactChecks(sessionId)` removes stale checks
- `releasePendingFactChecks(sessionId)` returns checks on pause detection

## Key Implementation Details

```typescript
// Verify claim against web sources
const result = await verifyClaim(claim.text);
if (result) {
  // Only queue if sources found (enforcing attribution)
  addPendingFactCheck(sessionId, claim.text, result, timestamp);
}

// Release fact-checks during natural pauses
const pending = releasePendingFactChecks(sessionId);
```

## Decisions Made

1. **Direct Tavily API**: Used @tavily/core directly since @langchain/tavily was unavailable
2. **3-second pause threshold**: Natural pause in text chat based on research
3. **Dual expiry**: Both time-based (60s) and message-based (5 messages) to prevent staleness
4. **Source attribution**: Returns null if no sources, ensuring every fact-check has attribution

## Deviations from Plan

1. **[Rule 3 - Blocking] Package substitution**: Used @tavily/core instead of @langchain/tavily
   - @langchain/tavily package was not available/installable
   - Direct Tavily API provides same functionality
   - No impact on verification quality

## Verification Results

- @tavily/core installed in package.json
- factCheckVerifier.ts exports verifyClaim
- factCheckQueue.ts exports all 4 functions
- Both files compile without TypeScript errors

## Files Changed

| File | Change Type | Lines |
|------|-------------|-------|
| package.json | Modified | +1 |
| src/lib/langgraph/factCheckVerifier.ts | Created | 102 |
| src/lib/langgraph/factCheckQueue.ts | Created | 135 |

## Environment Requirements

```
TAVILY_API_KEY=tvly-xxxxx
```

Get API key from: tavily.com -> Dashboard -> API Keys

## Next Steps

- Plan 05-03: Wire verification into stream API and display in UI
