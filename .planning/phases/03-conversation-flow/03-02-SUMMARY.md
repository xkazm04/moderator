---
phase: 03-conversation-flow
plan: 02
subsystem: moderator-stream-integration
tags: [sse, stream-api, moderator-ui, real-time]

dependency_graph:
  requires: [03-01-moderator-agent-metrics]
  provides: [moderator-introduction-display, heated-exchange-intervention, contextual-guidance]
  affects: [04-polish-phase]

tech_stack:
  added: []
  patterns: [sse-event-types, periodic-evaluation, auto-hide-ui]

key_files:
  created: []
  modified:
    - src/app/api/session/route.ts
    - src/app/api/stream/route.ts
    - src/hooks/useSSE.ts
    - src/components/layout/ModeratorPanel.tsx

decisions:
  - context: "Guidance evaluation frequency"
    choice: "Every 5 user turns (midpoint of 4-6 range)"
    reason: "Balances responsiveness with avoiding over-moderation"
  - context: "Moderator message auto-hide timing"
    choice: "10 seconds auto-hide for intervention/guidance"
    reason: "Long enough to read but doesn't clutter UI permanently"
  - context: "Introduction placement"
    choice: "Prepend to messages array with earliest timestamp"
    reason: "Ensures introduction appears at top of conversation"

metrics:
  duration: 4 min
  completed: 2026-02-01
---

# Phase 3 Plan 2: Moderator Stream Integration Summary

**One-liner:** Wired moderator agent into stream route with heated exchange detection, periodic guidance evaluation, and UI message styling differentiation.

## What Was Built

### Session API Extension (src/app/api/session/route.ts)
Extended the GET response to include moderator-related fields:
- `introduction`: The async-generated moderator introduction text
- `startedAt`: Session start timestamp for timing reference

Fields are undefined until async generation completes, allowing clients to poll or use SSE.

### Stream Route Integration (src/app/api/stream/route.ts)
Full moderator evaluation integrated into the streaming flow:

1. **Heated Exchange Detection**
   - After each supervisor response, retrieves message history from LangGraph state
   - Calls `detectHeatedExchange` with velocity pre-filter (fast path)
   - If heated, sends "moderator" SSE event with `moderatorType: "intervention"`

2. **Contextual Guidance**
   - Tracks last guidance turn per session to avoid over-moderation
   - Every 5 user turns, calls `evaluateConversation` for content analysis
   - If evaluation recommends intervention, sends "guidance" moderator event
   - Skips guidance check if intervention was already sent (no double-moderation)

3. **New SSE Event Type**
   ```json
   {
     "type": "moderator",
     "moderatorType": "intervention" | "guidance",
     "content": "..."
   }
   ```

### useSSE Hook Enhancement (src/hooks/useSSE.ts)
Extended to handle moderator-specific messages:

- Added `moderatorType` field to Message interface
- New "moderator" event handler creates AI messages with type set
- New `loadIntroduction()` function fetches from session API
- Introduction added as first message with correct timestamp
- Duplicate detection prevents re-adding introduction

### ModeratorPanel Styling (src/components/layout/ModeratorPanel.tsx)
Visual differentiation for moderator message types:

- **Introduction**: Subtle slate styling, fade-in animation, "Welcome" header
- **Intervention**: Amber/warning tone with border, prominent visibility
- **Guidance**: Blue/neutral tone with border, softer presentation
- **Auto-hide**: Recent messages fade after 10 seconds
- **Animation**: slide-in-from-bottom for smooth appearance

## Key Implementation Details

```typescript
// Stream route - moderator evaluation after supervisor response
const heatedResult = await detectHeatedExchange(messages, turnCount);
if (heatedResult.isHeated && heatedResult.interventionMessage) {
  sendModeratorMessage(controller, encoder, "intervention", heatedResult.interventionMessage);
}

// Periodic guidance (every 5 turns, skip if intervention sent)
if (!heatedResult.isHeated && turnCount - lastTurn >= GUIDANCE_INTERVAL) {
  const evaluation = await evaluateConversation(messages, turnCount);
  if (evaluation.shouldIntervene && evaluation.message) {
    sendModeratorMessage(controller, encoder, "guidance", evaluation.message);
  }
}

// ModeratorPanel - type-specific styling
const getMessageStyle = (type: "guidance" | "intervention") => {
  if (type === "intervention") {
    return { containerClass: "bg-amber-500/10 border-amber-500/30", ... };
  }
  return { containerClass: "bg-blue-500/10 border-blue-500/30", ... };
};
```

## Architecture Decisions

| Decision | Rationale |
|----------|-----------|
| Guidance every 5 turns | Midpoint of 4-6 range balances responsiveness vs over-moderation |
| Skip guidance if intervention sent | Prevents overwhelming users with multiple moderator messages |
| 10-second auto-hide | Long enough to read, doesn't permanently clutter the UI |
| Introduction as first message | Ensures logical conversation order with correct timestamp |

## Deviations from Plan

None - plan executed exactly as written.

## Testing Notes

Manual verification:
- TypeScript compiles without errors
- All key patterns verified present:
  - `detectHeatedExchange(` in stream/route.ts
  - `evaluateConversation(` in stream/route.ts
  - `introduction` in session/route.ts response
  - `moderatorType` in useSSE.ts

Full integration testing requires:
1. ANTHROPIC_API_KEY configured in .env.local
2. Two browser tabs joined to same session
3. Both users confirm presence (triggers introduction generation)
4. Rapid message exchange to trigger intervention
5. Normal conversation over 5+ turns for guidance check

## Next Phase Readiness

Phase 3 complete. All conversation flow features implemented:
- Moderator introduction appears when session activates
- Heated exchanges trigger intervention
- Periodic contextual guidance evaluates conversation health
- UI clearly distinguishes moderator message types

Ready for Phase 4 (Polish) or Phase 5+ features.

No blockers identified.
