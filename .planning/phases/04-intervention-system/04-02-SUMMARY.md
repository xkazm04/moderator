---
phase: 04
plan: 02
subsystem: moderation
tags: [intervention, escalation, warnings, mute, langgraph]

dependency-graph:
  requires: [04-01]
  provides:
    - InterventionLevel type
    - selectInterventionLevel function
    - InterventionHistory tracking
  affects: [04-03, 05-01]

tech-stack:
  added: []
  patterns:
    - Graduated escalation (passive -> warning -> intervention -> mute)
    - In-memory session-scoped state tracking
    - Warning threshold enforcement

key-files:
  created:
    - src/lib/langgraph/interventionHistory.ts
  modified:
    - src/lib/langgraph/moderatorAgent.ts

decisions:
  - id: warning-threshold
    choice: "2 warnings before mute allowed"
    reason: "Gives users opportunity to correct behavior, prevents aggressive moderation"
  - id: mute-requires-rapid-exchange
    choice: "Mute only with warnings >= threshold AND rapid exchange"
    reason: "Additional signal prevents muting during slow disagreements"

metrics:
  duration: 2 min
  completed: 2026-02-01
---

# Phase 4 Plan 2: Graduated Intervention Logic Summary

Graduated escalation system with warning tracking enabling moderator to escalate from passive observation through warning to intervention to mute.

## What Was Built

### 1. Intervention History Module (`interventionHistory.ts`)

New module tracking per-session, per-user intervention state:

```typescript
export interface UserInterventionState {
  warnings: number;
  lastWarningAt?: number;
  currentlyMuted: boolean;
}

export interface InterventionHistory {
  sessionId: string;
  warningsIssued: number;
  interventionCount: number;
  muteCount: number;
  byUser: Map<string, UserInterventionState>;
}
```

Key functions:
- `getInterventionHistory(sessionId)` - Get or create session history
- `recordWarning(sessionId, userId)` - Track warning issued
- `getUserWarnings(sessionId, userId)` - Get user's warning count
- `recordMute/recordUnmute` - Track mute state changes
- `clearHistory(sessionId)` - Cleanup when session ends

### 2. Graduated Intervention Selection (`moderatorAgent.ts`)

Added intervention level type and selection function:

```typescript
export type InterventionLevel =
  | "passive_observation"   // No action
  | "verbal_warning"        // Warning message
  | "active_intervention"   // Direct guidance
  | "mute";                 // Disable input

export interface InterventionDecision {
  level: InterventionLevel;
  message?: string;
  targetUserId?: string;
  targetSide?: "left" | "right";
  reason: string;
}
```

The `selectInterventionLevel()` function implements graduated escalation:

1. **Passive Observation** - When evaluation says no intervention needed
2. **Verbal Warning** - First offenses, records warning for future escalation
3. **Active Intervention** - Rapid exchange with escalation detected
4. **Mute** - Only when warnings >= 2 AND rapid exchange active

## Escalation Logic

```
shouldIntervene=false  ───────────────────────> passive_observation

shouldIntervene=true
  │
  ├─ warnings >= 2 AND rapidExchange ─────────> mute
  │
  ├─ rapidExchange only ──────────────────────> active_intervention
  │
  └─ else (first/second offense) ─────────────> verbal_warning
                                                 (records warning)
```

## Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Warning threshold | 2 | Opportunity to correct before mute |
| Mute requires rapid exchange | Yes | Additional signal prevents over-moderation |
| Per-user tracking | Yes | Individual accountability vs session-wide |
| In-memory storage | Yes | Appropriate for session-scoped data |

## Deviations from Plan

None - plan executed exactly as written.

## Files Changed

| File | Change | Lines |
|------|--------|-------|
| `src/lib/langgraph/interventionHistory.ts` | Created | +96 |
| `src/lib/langgraph/moderatorAgent.ts` | Modified | +90 |

## Commits

1. `6eb6ac2` - feat(04-02): add intervention history tracking module
2. `5ef5cda` - feat(04-02): add selectInterventionLevel with graduated escalation

## Verification Results

| Check | Status |
|-------|--------|
| TypeScript compiles | PASS |
| interventionHistory exports correct functions | PASS |
| InterventionLevel type exists | PASS |
| selectInterventionLevel function exists | PASS |
| Warning threshold (2) enforced | PASS |
| Mute requires warnings + rapid exchange | PASS |

## Next Phase Readiness

Ready for 04-03 (Integration with Conversation Flow):
- Intervention history tracking available
- selectInterventionLevel ready to be called from supervisor
- All types exported for integration
