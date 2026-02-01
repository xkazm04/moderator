# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-01)

**Core value:** Keep conversations honest, factual, and focused on solutions rather than empty words — with an AI moderator that has real-time research capabilities and can enforce civility.
**Current focus:** Phase 4 - Intervention System (next)

## Current Position

Phase: 4 of 7 (Intervention System)
Plan: 2 of 3 in current phase
Status: In progress
Last activity: 2026-02-01 - Completed 04-02-PLAN.md (graduated intervention logic)

Progress: [██████░░░░] 67% (Phase 4)
Overall: [█████░░░░░] 52% (3.7/7 phases)

## Performance Metrics

**Velocity:**
- Total plans completed: 11
- Average duration: 3.0 min
- Total execution time: 33 min

**By Phase:**

| Phase | Plans | Total | Avg/Plan | Status |
|-------|-------|-------|----------|--------|
| 01-core-infrastructure | 3 | 12 min | 4 min | COMPLETE |
| 02-supervisor-real-time | 3 | 8 min | 2.7 min | COMPLETE |
| 03-conversation-flow | 3 | 9 min | 3 min | COMPLETE |
| 04-intervention-system | 2 | 4 min | 2 min | IN PROGRESS |

**Recent Trend:**
- Last 5 plans: 03-02 (4 min), 03-03 (3 min), 04-01 (2 min), 04-02 (2 min)
- Trend: Steady execution velocity

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Used messagesStateReducer from langgraph instead of custom reducer
- Tailwind CSS 4 with @tailwindcss/postcss plugin
- ChatAnthropic with claude-sonnet-4-20250514 for supervisor
- CSS Grid grid-cols-[1fr_auto_1fr] for flexible three-column layout
- Geometric SVG design for moderator to emphasize non-human AI nature
- Blue accent for User A, green accent for User B
- crypto.randomUUID() for session IDs (built-in, no uuid package)
- Atomic check-and-set pattern for slot claiming to prevent race conditions
- Polling stops when phase becomes active (SSE takes over)
- Use zod for request validation in stream endpoint
- HumanMessage.additional_kwargs stores user metadata (userId, side, timestamp)
- sessionId as thread_id ensures shared conversation context
- Direct ChatAnthropic for moderator functions (avoids polluting conversation state)
- Async introduction generation on phase transition (non-blocking)
- Velocity pre-filter before LLM evaluation (reduces latency)
- Guidance evaluation every 5 user turns (balances responsiveness vs over-moderation)
- 10-second auto-hide for intervention/guidance messages
- Mute state stored directly on SessionSlot rather than separate structure
- mutedAt and mutedReason cleared on unmute (not preserved for history)
- Warning threshold of 2 before mute allowed (graduated escalation)
- Mute requires both warning threshold AND rapid exchange (prevents over-moderation)

### Pending Todos

None yet.

### Blockers/Concerns

- User needs to set ANTHROPIC_API_KEY in .env.local before supervisor can be invoked

## Session Continuity

Last session: 2026-02-01
Stopped at: Completed 04-02-PLAN.md (graduated intervention logic)
Resume file: None
Next step: Execute 04-03-PLAN.md (integration with conversation flow)

---
*State initialized: 2026-02-01*
*Last updated: 2026-02-01*
