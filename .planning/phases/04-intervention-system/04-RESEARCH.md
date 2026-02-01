# Phase 4: Intervention System - Research

**Researched:** 2026-02-01
**Domain:** Real-time user state management, graduated AI moderation responses, mute/unmute UX patterns
**Confidence:** HIGH

## Summary

Phase 4 implements the intervention system where the AI moderator can mute/unmute participants with graduated response levels. The domain spans four technical areas: (1) server-side mute state management per session/user, (2) broadcasting state changes to clients via SSE, (3) UI input disabling based on mute state, and (4) graduated confidence-based intervention decisions.

The project already has Phase 3 infrastructure including `evaluateConversation()` which returns intervention decisions, `detectHeatedExchange()` for rapid exchange detection, and SSE streaming with moderator message types. The intervention system builds on this by adding mute state to the session store, new SSE event types for mute/unmute notifications, UI state binding to disable inputs, and a graduated response level decision tree (passive observation, verbal warning, active intervention, mute).

**Primary recommendation:** Extend Session type with per-slot mute state, add dedicated mute/unmute SSE events, create `selectInterventionLevel()` function that maps conversation analysis confidence to graduated response levels, and implement client-side mute state handling in useSSE hook that disables the input field.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Session store (custom) | N/A | Server-side mute state per user slot | Already in use for session management |
| SSE (ReadableStream) | Built-in | Broadcast mute/unmute events | Already in use for message streaming |
| React useState | 19.2.3 | Client-side mute state binding | Native React, declarative UI updates |
| zod | 4.3.6 | Validate intervention requests | Already in use for request validation |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @langchain/anthropic | 1.3.13+ | Confidence-based evaluation | For determining intervention level |
| framer-motion | 12.29.2 | Animate mute state transitions | Visual feedback on state change |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| SSE mute events | WebSocket | SSE sufficient for unidirectional server-to-client mute notifications; WebSocket adds complexity |
| Session store mute state | LangGraph state | Session store simpler, mute state not conversation history |
| Boolean mute flag | Mute timestamp + duration | Boolean simpler for indefinite mutes controlled by moderator |

**Installation:**
No new dependencies needed. All required packages already installed.

## Architecture Patterns

### Recommended Project Structure
```
src/lib/session/
├── types.ts              # Add MuteState to SessionSlot
└── store.ts              # Add setMuteState() method

src/lib/langgraph/
├── moderatorAgent.ts     # Add selectInterventionLevel()
└── conversationMetrics.ts # Existing, used for confidence signals

src/app/api/
├── stream/route.ts       # Add sendMuteEvent(), handle intervention actions
└── intervention/route.ts # New: manual mute/unmute endpoint (optional)

src/hooks/
└── useSSE.ts             # Add muteState handling

src/components/layout/
└── UserPanel.tsx         # Bind disabled prop to mute state
```

### Pattern 1: Server-Side Mute State in Session
**What:** Store mute state per user slot in the session, not in LangGraph conversation state
**When to use:** Mute state is UI control state, not conversation history
**Example:**
```typescript
// Source: Session management pattern (existing src/lib/session/types.ts)
// Extend SessionSlot with mute state

export interface SessionSlot {
  userId: string;
  joinedAt: number;
  confirmed: boolean;
  muted: boolean;           // NEW: Is this user currently muted?
  mutedAt?: number;         // NEW: When they were muted (for logging)
  mutedReason?: string;     // NEW: Why they were muted (intervention level)
}
```

### Pattern 2: SSE Event for Mute State Changes
**What:** Dedicated SSE event type for broadcasting mute/unmute to clients
**When to use:** Whenever moderator decision results in mute state change
**Example:**
```typescript
// Source: Existing stream API pattern (src/app/api/stream/route.ts)
// New event type for mute state changes

type MuteEventType = "mute_state_change";

interface MuteStateEvent {
  type: "mute_state_change";
  targetUserId: string;
  targetSide: "left" | "right";
  muted: boolean;
  reason: string;
  timestamp: number;
}

function sendMuteEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  event: MuteStateEvent
) {
  controller.enqueue(
    encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
  );
}
```

### Pattern 3: Graduated Intervention Levels
**What:** Decision tree mapping conversation analysis to specific response actions
**When to use:** After evaluateConversation() returns shouldIntervene=true
**Example:**
```typescript
// Source: AI moderation best practices (web research verified)
// Pattern: Confidence thresholds drive graduated response

export type InterventionLevel =
  | "passive_observation"   // No action, continue monitoring
  | "verbal_warning"        // Send warning message, no restrictions
  | "active_intervention"   // Direct guidance message
  | "mute";                 // Disable user input

interface InterventionDecision {
  level: InterventionLevel;
  message?: string;
  targetUserId?: string;
  targetSide?: "left" | "right";
  reason: string;
}

/**
 * Select intervention level based on conversation analysis signals.
 * Uses multiple factors: velocity, sentiment, repeat offenses, escalation trajectory.
 */
export function selectInterventionLevel(
  metrics: MessageMetrics,
  evaluationResult: EvaluationResult,
  sessionHistory: InterventionHistory
): InterventionDecision {
  // Level 4: Mute - Repeated violations or severe escalation
  if (sessionHistory.warningsIssued >= 2 && evaluationResult.shouldIntervene) {
    return {
      level: "mute",
      targetSide: identifyAggressorSide(evaluationResult),
      reason: "Repeated violations after warnings",
    };
  }

  // Level 3: Active intervention - Clear escalation detected
  if (metrics.rapidExchangeDetected && evaluationResult.shouldIntervene) {
    return {
      level: "active_intervention",
      message: evaluationResult.message,
      reason: "Escalation detected, intervention required",
    };
  }

  // Level 2: Verbal warning - Potential issue, first occurrence
  if (evaluationResult.shouldIntervene) {
    return {
      level: "verbal_warning",
      message: generateWarningMessage(evaluationResult.reason),
      reason: "First warning for potential violation",
    };
  }

  // Level 1: Passive observation - No issues detected
  return {
    level: "passive_observation",
    reason: "Conversation proceeding normally",
  };
}
```

### Pattern 4: Client-Side Mute State Binding
**What:** Disable input field based on mute state received via SSE
**When to use:** UserPanel renders input field
**Example:**
```typescript
// Source: React declarative state pattern (react.dev/learn/managing-state)
// Pattern: Boolean state drives disabled prop

// In useSSE hook:
const [isMuted, setIsMuted] = useState(false);

// Handle SSE mute event:
if (parsed.type === "mute_state_change") {
  if (parsed.targetUserId === userId) {
    setIsMuted(parsed.muted);
  }
}

return { messages, isStreaming, error, isMuted, sendMessage, ... };

// In UserPanel:
<input
  type="text"
  disabled={isStreaming || isMuted}
  className={`... ${isMuted ? "opacity-50 cursor-not-allowed" : ""}`}
/>
{isMuted && (
  <div className="text-sm text-red-400 bg-red-500/10 px-2 py-1 rounded">
    You have been muted by the moderator
  </div>
)}
```

### Pattern 5: Intervention History Tracking
**What:** Track warnings and interventions per session for graduated escalation
**When to use:** Determining whether to escalate from warning to mute
**Example:**
```typescript
// Source: Graduated enforcement pattern (web research verified)
// Pattern: Track interventions to inform escalation decisions

interface InterventionHistory {
  sessionId: string;
  warningsIssued: number;
  lastWarningAt?: number;
  interventionCount: number;
  muteCount: number;
  byUser: Map<string, {
    warnings: number;
    lastWarning?: number;
    currentlyMuted: boolean;
  }>;
}

// Store in session or separate Map keyed by sessionId
const interventionHistory: Map<string, InterventionHistory> = new Map();
```

### Anti-Patterns to Avoid
- **Mute without warning:** Always issue at least one verbal warning before muting (except extreme violations); sudden mutes feel punitive
- **Global mute state:** Store mute per-user, not per-session; both users should not be muted together
- **Mute in LangGraph state:** Mute is UI control, not conversation history; keep in session store
- **No unmute path:** Always provide way to restore participation after cool-down period
- **Mute without explanation:** Always send message explaining why user was muted

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Conversation evaluation | Custom sentiment rules | evaluateConversation() (existing) | Already handles nuanced detection |
| Rapid exchange detection | Manual timestamp comparison | analyzeMessageVelocity() (existing) | Already calculates velocity metrics |
| Request validation | Manual field checks | zod schema | Already in use, type-safe |
| State broadcasting | Custom event format | SSE with typed events | Already implemented pattern |

**Key insight:** Phase 3 built the analysis infrastructure. Phase 4 adds the action layer on top without duplicating detection logic.

## Common Pitfalls

### Pitfall 1: Race Condition on Mute State Broadcast
**What goes wrong:** User sends message just as mute event is being processed, message goes through
**Why it happens:** Client receives mute event but hasn't disabled input yet
**How to avoid:** Server-side validation: check mute state in stream route BEFORE processing message
**Warning signs:** Muted user occasionally sends one more message after mute event

### Pitfall 2: Mute Indicator Not Visible in Other Panel
**What goes wrong:** User A doesn't know User B was muted, thinks conversation stopped
**Why it happens:** Mute event only sent to muted user's SSE stream
**How to avoid:** Broadcast mute events to ALL session participants, show indicator on muted user's panel
**Warning signs:** Confusion about why other user stopped responding

### Pitfall 3: No Way to Unmute
**What goes wrong:** Muted user stays muted forever, session becomes unusable
**Why it happens:** Only implemented mute path, forgot unmute
**How to avoid:** Implement unmute as inverse operation; consider auto-unmute after cooldown period
**Warning signs:** Sessions always end after a mute with no recovery

### Pitfall 4: Intervening on Both Users Simultaneously
**What goes wrong:** Both users muted at once when exchange gets heated
**Why it happens:** Detection triggered without identifying which user to mute
**How to avoid:** Analysis should identify aggressor based on content, timing, escalation initiator
**Warning signs:** "Fair" but useless interventions that stop conversation entirely

### Pitfall 5: Escalation Too Fast
**What goes wrong:** User gets muted after single inappropriate message
**Why it happens:** No warning count tracking, jumped straight to mute
**How to avoid:** Track warnings per user; require threshold before mute (e.g., 2 warnings)
**Warning signs:** Users complain moderation is "too aggressive"

### Pitfall 6: Mute Message Lost in Stream
**What goes wrong:** Mute notification appears briefly then scrolls away, user confused why input disabled
**Why it happens:** Mute message treated like regular chat message
**How to avoid:** Persistent mute indicator separate from message stream (banner/overlay)
**Warning signs:** Users try to type, nothing happens, no explanation visible

## Code Examples

Verified patterns from official sources and existing codebase:

### Extending Session Store for Mute State
```typescript
// Source: Existing session store pattern (src/lib/session/store.ts)

/**
 * Set mute state for a user in a session.
 * @returns false if session/user not found
 */
setMuteState(
  sessionId: string,
  userId: string,
  muted: boolean,
  reason?: string
): boolean {
  const session = this.sessions.get(sessionId);
  if (!session) return false;

  // Find which slot the user is in
  let slot: SessionSlot | null = null;
  let side: "left" | "right" | null = null;

  if (session.slots.left?.userId === userId) {
    slot = session.slots.left;
    side = "left";
  } else if (session.slots.right?.userId === userId) {
    slot = session.slots.right;
    side = "right";
  }

  if (!slot) return false;

  slot.muted = muted;
  if (muted) {
    slot.mutedAt = Date.now();
    slot.mutedReason = reason;
  } else {
    slot.mutedAt = undefined;
    slot.mutedReason = undefined;
  }

  return true;
}

/**
 * Check if a user is muted in a session.
 */
isMuted(sessionId: string, userId: string): boolean {
  const session = this.sessions.get(sessionId);
  if (!session) return false;

  if (session.slots.left?.userId === userId) {
    return session.slots.left.muted || false;
  }
  if (session.slots.right?.userId === userId) {
    return session.slots.right.muted || false;
  }

  return false;
}
```

### Stream Route with Mute Check
```typescript
// Source: Existing stream route pattern (src/app/api/stream/route.ts)

export async function POST(request: Request) {
  // ... existing validation ...

  const { message, sessionId, userId, side } = parseResult.data;

  // Validate session exists and is active
  const session = sessionStore.get(sessionId);
  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  // NEW: Check if user is muted before processing message
  if (sessionStore.isMuted(sessionId, userId)) {
    return Response.json(
      { error: "You are currently muted", code: "USER_MUTED" },
      { status: 403 }
    );
  }

  // ... rest of existing stream logic ...
}
```

### Handling Mute Events in useSSE
```typescript
// Source: Existing useSSE pattern (src/hooks/useSSE.ts)

export function useSSE(options: UseSSEOptions): UseSSEReturn {
  const { sessionId, userId, side } = options;
  const [isMuted, setIsMuted] = useState(false);
  const [muteReason, setMuteReason] = useState<string | null>(null);

  // ... existing state ...

  // Handle mute events in SSE processing:
  if (parsed.type === "mute_state_change") {
    if (parsed.targetUserId === userId) {
      setIsMuted(parsed.muted);
      setMuteReason(parsed.muted ? parsed.reason : null);
    }
    // Also add to messages for visibility
    const muteMessage: Message = {
      id: crypto.randomUUID(),
      content: parsed.muted
        ? `${parsed.reason}. You have been muted.`
        : "You have been unmuted. You may resume participating.",
      side: null,
      timestamp: parsed.timestamp,
      type: "ai",
      moderatorType: "intervention",
    };
    setMessages((prev) => [...prev, muteMessage]);
  }

  return {
    messages,
    isStreaming,
    error,
    isMuted,          // NEW
    muteReason,       // NEW
    sendMessage,
    loadHistory,
    loadIntroduction
  };
}
```

### Muted Input UI State
```typescript
// Source: React declarative state pattern (react.dev/learn/managing-state)

// In UserPanel.tsx, chat input section:
<div className="flex gap-2 p-2 border-t border-border-primary">
  <input
    type="text"
    value={inputValue}
    onChange={(e) => setInputValue(e.target.value)}
    onKeyDown={handleKeyDown}
    placeholder={isMuted ? "You are muted" : "Type a message..."}
    disabled={isStreaming || isMuted}
    className={`flex-1 px-3 py-2 bg-surface-secondary border border-border-primary rounded-lg
              text-text-primary placeholder:text-text-muted
              focus:outline-none focus:ring-2 ${accentRing} focus:border-transparent
              disabled:opacity-50 disabled:cursor-not-allowed
              ${isMuted ? "bg-red-500/5 border-red-500/20" : ""}
              transition-colors duration-200`}
  />
  <motion.button
    onClick={handleSend}
    disabled={isStreaming || !inputValue.trim() || isMuted}
    // ... existing button props ...
  >
    {isMuted ? "Muted" : isStreaming ? <LoadingDots /> : "Send"}
  </motion.button>
</div>

{/* Persistent mute banner */}
{isMuted && (
  <motion.div
    initial={{ opacity: 0, y: -10 }}
    animate={{ opacity: 1, y: 0 }}
    className="mx-2 mb-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg"
  >
    <span className="text-sm text-red-400">
      You have been muted: {muteReason}
    </span>
  </motion.div>
)}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Immediate mute on violation | Graduated response (warn, then mute) | 2024-2025 | Reduces user frustration, maintains engagement |
| Manual moderator mute button | AI-recommended mute with human confirmation | 2025-2026 | Faster response while keeping human in loop |
| Keyword-based mute triggers | LLM contextual evaluation | 2025-2026 | Better accuracy, fewer false positives |
| Single timeout duration | Configurable/graduated cooldown | 2025-2026 | Proportional response to severity |

**Deprecated/outdated:**
- Hard-coded word lists for mute triggers: Too brittle, misses context
- Muting both users on conflict: Punishes victim alongside aggressor
- No warning before mute: Considered poor UX, users need chance to self-correct

## Open Questions

1. **Auto-unmute duration**
   - What we know: Users should be unmuted eventually to continue conversation
   - What's unclear: Optimal cooldown period (30 seconds? 2 minutes? Manual only?)
   - Recommendation: Start with manual unmute only; add auto-unmute in future iteration if needed

2. **Aggressor identification accuracy**
   - What we know: LLM can analyze content to identify who escalated
   - What's unclear: How reliable this is for edge cases (mutual escalation)
   - Recommendation: When unclear, issue warning to both but only mute after repeated violations from one side

3. **Cross-session intervention history**
   - What we know: Tracking warnings per session is clear
   - What's unclear: Should problem users carry history across sessions?
   - Recommendation: Keep per-session for Phase 4; consider persistent reputation in future phase

4. **Intervention timing precision**
   - What we know: MOD-04 requires "intelligent intervention timing"
   - What's unclear: Exact criteria for "when" beyond "heated exchange detected"
   - Recommendation: Use existing velocity + LLM evaluation; timing is implicit in detection

## Sources

### Primary (HIGH confidence)
- Existing codebase: src/lib/session/store.ts, src/lib/langgraph/moderatorAgent.ts, src/app/api/stream/route.ts
- React Documentation: Managing State - https://react.dev/learn/managing-state
- Phase 3 Research: Patterns for conversation evaluation and SSE streaming

### Secondary (MEDIUM confidence)
- LLM Confidence Thresholds: https://www.confident-ai.com/blog/llm-evaluation-metrics-everything-you-need-for-llm-evaluation
- Chat Moderation Graduated Response: https://getstream.io/blog/chat-moderation/
- AI Escalation Protocols: https://aign.global/ai-governance-insights/patrick-upmann/ai-escalation-protocols-addressing-risks-with-clear-and-efficient-procedures/

### Tertiary (LOW confidence)
- De-escalation frameworks with AI: https://www.gaslightingcheck.com/blog/how-ai-enhances-de-escalation-frameworks (general patterns, not library-specific)
- Chat moderator UX patterns: https://hugoinc.com/resources/chat-moderation-services/ (conceptual, not code)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Using existing libraries, no new dependencies
- Architecture: HIGH - Patterns follow existing codebase conventions, verified with React docs
- Pitfalls: MEDIUM - Based on state management best practices and chat moderation research
- Graduated response: MEDIUM - Industry patterns verified but specific thresholds need tuning

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable domain, patterns well-established)
