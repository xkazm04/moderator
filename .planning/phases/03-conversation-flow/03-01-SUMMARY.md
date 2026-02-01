---
phase: 03-conversation-flow
plan: 01
subsystem: langgraph-moderator
tags: [langgraph, moderator, conversation-metrics, introduction-generation]

dependency_graph:
  requires: [02-supervisor-real-time]
  provides: [moderator-introduction, conversation-evaluation, velocity-tracking, heated-exchange-detection]
  affects: [03-02-escalation-api]

tech_stack:
  added: []
  patterns: [direct-llm-invocation, async-hook-on-phase-transition, velocity-pre-filter]

key_files:
  created:
    - src/lib/langgraph/moderatorAgent.ts
    - src/lib/langgraph/conversationMetrics.ts
  modified:
    - src/lib/session/store.ts
    - src/lib/session/types.ts

decisions:
  - context: "Introduction generation approach"
    choice: "Direct ChatAnthropic invocation instead of supervisorGraph"
    reason: "Avoids polluting conversation state with meta-prompts"
  - context: "Phase transition hook"
    choice: "Async introduction generation that does not block confirmPresence"
    reason: "Prevents pitfall #1 (race condition) while keeping UX responsive"
  - context: "Heated exchange detection"
    choice: "Velocity pre-filter before LLM evaluation"
    reason: "Fast metrics check avoids unnecessary LLM latency per pitfall #2"

metrics:
  duration: 2 min
  completed: 2026-02-01
---

# Phase 3 Plan 1: Moderator Agent and Metrics Summary

**One-liner:** Direct LLM invocation for moderator introductions and conversation evaluation with velocity-based pre-filtering for heated exchange detection.

## What Was Built

### moderatorAgent.ts
Core moderator intelligence module with two functions:
- `generateModeratorIntroduction(sessionId, topics)`: Generates 2-3 sentence introductions establishing moderator neutrality and referencing discussion topics
- `evaluateConversation(messages, turnCount)`: Evaluates conversation state and returns intervention decision with optional message

Uses direct ChatAnthropic invocation (not supervisorGraph) to avoid polluting conversation state. Temperature 0.6 for consistent but natural responses.

### conversationMetrics.ts
Conversation analysis module with velocity tracking:
- `analyzeMessageVelocity(messages, windowSize)`: Calculates message frequency and detects rapid exchanges (>6 msgs/min threshold)
- `detectHeatedExchange(messages, turnCount)`: Combines velocity pre-filter with LLM evaluation for robust escalation detection

Filters AI messages before velocity calculation to prevent false positives per research pitfall #6.

### Session Store Extensions
Extended session types and store:
- Added `topics`, `introduction`, `startedAt` fields to Session interface
- `confirmPresence` now triggers async introduction generation when session becomes active
- Added `getIntroduction(sessionId)` and `setTopics(sessionId, topics)` accessors

## Key Implementation Details

```typescript
// Direct LLM invocation pattern (moderatorAgent.ts)
const moderatorModel = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.6,
});

// Async hook on phase transition (store.ts)
if (session.phase === "active") {
  void this.generateAndStoreIntroduction(sessionId, session.topics || []);
}

// Velocity pre-filter (conversationMetrics.ts)
if (!metrics.rapidExchangeDetected) {
  return { isHeated: false }; // Skip LLM call
}
```

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| Direct ChatAnthropic vs supervisorGraph | Meta-prompts for evaluation should not appear in conversation history |
| Async introduction generation | Non-blocking keeps confirmPresence fast; clients poll or receive via SSE |
| >6 msgs/min threshold | Industry standard for rapid exchange detection per research |
| Filter AI messages from velocity | Moderator messages should not trigger false positive escalation detection |

## Deviations from Plan

None - plan executed exactly as written.

## Testing Notes

Manual verification:
- TypeScript compiles without errors
- All exports verified present
- File structure matches expected layout

Functional testing requires ANTHROPIC_API_KEY and will be verified in integration:
- Introduction generation quality
- Evaluation accuracy for heated vs normal conversations
- Velocity detection accuracy with real message patterns

## Next Phase Readiness

Ready for 03-02 (Escalation Detection API):
- `detectHeatedExchange` function ready for API endpoint integration
- `getIntroduction` accessor ready for SSE delivery
- All core detection logic implemented and exported

No blockers identified.
