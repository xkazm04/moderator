# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-01)

**Core value:** Keep conversations honest, factual, and focused on solutions rather than empty words — with an AI moderator that has real-time research capabilities and can enforce civility.
**Current focus:** Phase 6 - Audio Output (pending verification)

## Current Position

Phase: 6 of 7 (Audio Output) - CHECKPOINT
Plan: 2 of 2 in current phase
Status: Phase 5 & 7 complete, Phase 6 awaiting audio verification
Last activity: 2026-02-01 - Redesigned to use Gemini with Google Search grounding

Progress: [████████░░] 80% (Phase 6 pending verification)
Overall: [████████░░] 86% (6/7 phases, Phase 6 checkpoint)

## Performance Metrics

**Velocity:**
- Total plans completed: 16
- Average duration: 2.9 min
- Total execution time: 47 min

**By Phase:**

| Phase | Plans | Total | Avg/Plan | Status |
|-------|-------|-------|----------|--------|
| 01-core-infrastructure | 3 | 12 min | 4 min | COMPLETE |
| 02-supervisor-real-time | 3 | 8 min | 2.7 min | COMPLETE |
| 03-conversation-flow | 3 | 9 min | 3 min | COMPLETE |
| 04-intervention-system | 4 | 9 min | 2.3 min | COMPLETE |
| 05-fact-checking | 3 | 11 min | 3.7 min | COMPLETE |
| 06-audio-output | 2 | - | - | CHECKPOINT |
| 07-prep-phase-testing | 3 | 9 min | 3 min | COMPLETE |

**Recent Trend:**
- Last 5 plans: 05-01 (3 min), 05-02 (4 min), 05-03 (4 min)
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
- Mute notification added as intervention message in chat for visibility
- Mute banner positioned above input area with persistent red styling
- Send button text changes to "Muted" for clear communication
- 60-second cooling period for automatic unmute (MUTE_COOLDOWN_MS)
- Lazy evaluation for mute expiry (check on message attempt, not background timer)
- Only extract high/medium confidence claims, skip low
- Gemini 3 Flash with Google Search grounding for fact-checking and topic research (replaces Tavily)
- 3-second pause threshold for releasing fact-checks
- 60 seconds or 5 messages expiry for pending fact-checks
- Fire-and-forget claim processing (don't block SSE)
- 15-second auto-hide for fact-check display

### Pending Todos

None yet.

### Blockers/Concerns

- User needs to set ANTHROPIC_API_KEY in .env.local before supervisor can be invoked
- User needs to set GOOGLE_API_KEY in .env.local for fact-checking and topic research (system degrades gracefully without it)

## Session Continuity

Last session: 2026-02-01
Stopped at: Redesigned fact-checking/research to use Gemini + Google Search
Resume file: None
Next step: Verify Phase 6 audio playback, then all phases complete

---
*State initialized: 2026-02-01*
*Last updated: 2026-02-01*
