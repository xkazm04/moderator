# Phase 2: Supervisor & Real-Time - Research

**Researched:** 2026-02-01
**Domain:** Real-time messaging, slot management, LangGraph conversation state, SSE + POST pattern
**Confidence:** HIGH

## Summary

This research covers implementing real-time two-user messaging with moderator awareness for the Moderator AI platform. The phase builds on Phase 1's SSE streaming infrastructure and LangGraph supervisor to add slot management (two users join left/right panels), presence confirmation, bidirectional messaging, and conversation persistence.

The standard approach combines:
- **SSE + POST pattern** - Clients receive messages via existing SSE stream, send messages via POST requests to the same endpoint
- **LangGraph checkpointer with shared thread_id** - Both users and moderator share a single `thread_id` for the conversation; all messages flow through the supervisor graph and persist via `MemorySaver`
- **Server-side session state** - A simple in-memory session store manages slot occupancy, presence confirmation, and session phase; this is acceptable for Phase 2 development but should migrate to Redis/database for production
- **Polling for session state** - A separate GET endpoint provides session state (slots, presence, phase) with client-side polling at reasonable intervals (2-5 seconds)

**Primary recommendation:** Use the existing `/api/stream` endpoint for message exchange (POST to send, SSE to receive), add a `/api/session` endpoint for slot management and presence polling, and leverage LangGraph's shared `thread_id` so both users and the moderator see the same conversation state.

## Standard Stack

The established libraries/tools for this phase:

### Core (From Phase 1)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @langchain/langgraph | 1.1.x | Graph-based orchestration with checkpointing | Already installed, provides `MemorySaver` for session persistence |
| @langchain/langgraph-supervisor | 1.0.x | Supervisor pattern | Already configured, handles message routing |
| Next.js | 16.1.6 | API routes for SSE + POST + GET | Already configured, App Router with streaming support |
| React | 19.2.3 | Client-side state management | Already installed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zod | 4.x | Message and session schema validation | Validate incoming POST data, session state |
| uuid | 9.x | Generate session IDs | Create unique session identifiers |

### Not Needed Yet
| Library | Why Not |
|---------|---------|
| Socket.IO | SSE + POST sufficient for this phase; WebSockets add complexity without benefit for text-only messaging |
| Redis | In-memory session state acceptable for Phase 2; migrate to Redis if moving to production/serverless |
| Zustand | React useState + Context sufficient for session state; Zustand useful if state becomes complex later |

**Installation:**
```bash
# uuid for session ID generation (if not using crypto.randomUUID)
npm install uuid
npm install -D @types/uuid
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── app/
│   └── api/
│       ├── stream/
│       │   └── route.ts       # SSE streaming + message POST (extend from Phase 1)
│       └── session/
│           └── route.ts       # Session state: slots, presence, phase
├── components/
│   └── layout/
│       └── UserPanel.tsx      # Enhanced with chat UI, slot claiming
├── hooks/
│   ├── useSSE.ts              # Existing SSE hook (extend for messages)
│   └── useSession.ts          # NEW: Session state polling hook
└── lib/
    ├── langgraph/
    │   ├── supervisor.ts      # Extend prompt for two-user facilitation
    │   └── state.ts           # Add user metadata to state
    └── session/
        └── store.ts           # NEW: In-memory session store
```

### Pattern 1: SSE + POST for Bidirectional Messaging
**What:** Client sends messages via POST to `/api/stream`, receives all messages (including own echo and other user's messages) via SSE stream
**When to use:** Real-time chat where server needs to process/route all messages

**Example:**
```typescript
// Source: Phase 1 research + Upstash blog pattern
// File: app/api/stream/route.ts - Extended

import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { HumanMessage } from "@langchain/core/messages";
import { sessionStore } from "@/lib/session/store";

export async function POST(request: Request) {
  const { message, sessionId, userId, side } = await request.json();

  // Validate user is in session and session is active
  const session = sessionStore.get(sessionId);
  if (!session || session.phase !== "active") {
    return Response.json({ error: "Session not active" }, { status: 400 });
  }

  // Create message with user metadata
  const humanMessage = new HumanMessage({
    content: message,
    additional_kwargs: { userId, side, timestamp: Date.now() }
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Broadcast to all connected clients
      // ... stream from supervisorGraph with shared thread_id = sessionId
    }
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8" }
  });
}
```

### Pattern 2: Shared Thread ID for Multi-User Conversation
**What:** Both users share the same LangGraph `thread_id` (which equals `sessionId`); all messages flow through the supervisor and are checkpointed together
**When to use:** When moderator needs full visibility of conversation between two parties

**Example:**
```typescript
// Source: LangGraph persistence docs
// File: lib/langgraph/supervisor.ts - Extended

import { ChatAnthropic } from "@langchain/anthropic";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { MemorySaver } from "@langchain/langgraph";

const model = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.7,
});

const workflow = createSupervisor({
  agents: [],
  llm: model,
  prompt: `You are an AI conversation moderator facilitating discussion between two users.
User A (left panel, blue) and User B (right panel, green) are communicating through you.

Your responsibilities:
1. Observe all messages between the two users
2. Maintain neutrality and facilitate productive dialogue
3. Intervene only when asked or if conversation becomes unproductive
4. Track the full conversation history for context

When a user sends a message, acknowledge receipt and relay to the other user.
Keep your interventions minimal unless specifically needed.`,
});

const checkpointer = new MemorySaver();

export const supervisorGraph = workflow.compile({
  checkpointer,
});

// Usage: Both users use same sessionId as thread_id
// const config = { configurable: { thread_id: sessionId } };
```

### Pattern 3: Session Store for Slot Management
**What:** In-memory store tracking session state: which slots are occupied, presence confirmation, session phase
**When to use:** Managing pre-conversation state before messages start

**Example:**
```typescript
// Source: Based on patterns from Next.js session management research
// File: lib/session/store.ts

interface SessionSlot {
  userId: string;
  joinedAt: number;
  confirmed: boolean;
}

interface Session {
  id: string;
  createdAt: number;
  phase: "waiting" | "confirming" | "active" | "ended";
  slots: {
    left: SessionSlot | null;
    right: SessionSlot | null;
  };
}

class SessionStore {
  private sessions = new Map<string, Session>();

  create(): Session {
    const id = crypto.randomUUID();
    const session: Session = {
      id,
      createdAt: Date.now(),
      phase: "waiting",
      slots: { left: null, right: null },
    };
    this.sessions.set(id, session);
    return session;
  }

  joinSlot(sessionId: string, slot: "left" | "right", userId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session || session.slots[slot]) return false;

    session.slots[slot] = { userId, joinedAt: Date.now(), confirmed: false };

    // Transition to confirming when both slots filled
    if (session.slots.left && session.slots.right) {
      session.phase = "confirming";
    }
    return true;
  }

  confirmPresence(sessionId: string, userId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session || session.phase !== "confirming") return false;

    const slot = session.slots.left?.userId === userId ? "left" :
                 session.slots.right?.userId === userId ? "right" : null;
    if (!slot || !session.slots[slot]) return false;

    session.slots[slot]!.confirmed = true;

    // Transition to active when both confirmed
    if (session.slots.left?.confirmed && session.slots.right?.confirmed) {
      session.phase = "active";
    }
    return true;
  }

  get(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }
}

export const sessionStore = new SessionStore();
```

### Pattern 4: Session State Polling Hook
**What:** Client-side hook that polls `/api/session` endpoint at intervals to get current session state
**When to use:** Displaying slot occupancy, presence status, and session phase

**Example:**
```typescript
// Source: Based on polling patterns research
// File: hooks/useSession.ts

"use client";
import { useState, useEffect, useCallback } from "react";

interface SessionState {
  id: string;
  phase: "waiting" | "confirming" | "active" | "ended";
  slots: {
    left: { userId: string; confirmed: boolean } | null;
    right: { userId: string; confirmed: boolean } | null;
  };
}

export function useSession(sessionId: string | null, pollingInterval = 3000) {
  const [session, setSession] = useState<SessionState | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchSession = useCallback(async () => {
    if (!sessionId) return;

    try {
      const res = await fetch(`/api/session?id=${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setSession(data);
      }
    } catch (error) {
      console.error("Failed to fetch session:", error);
    }
  }, [sessionId]);

  // Initial fetch
  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Polling (only when not in active phase - once active, SSE handles updates)
  useEffect(() => {
    if (!sessionId || session?.phase === "active") return;

    const interval = setInterval(fetchSession, pollingInterval);
    return () => clearInterval(interval);
  }, [sessionId, session?.phase, pollingInterval, fetchSession]);

  const joinSlot = useCallback(async (slot: "left" | "right", userId: string) => {
    if (!sessionId) return false;

    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", sessionId, slot, userId }),
    });

    if (res.ok) {
      await fetchSession();
      return true;
    }
    return false;
  }, [sessionId, fetchSession]);

  const confirmPresence = useCallback(async (userId: string) => {
    if (!sessionId) return false;

    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm", sessionId, userId }),
    });

    if (res.ok) {
      await fetchSession();
      return true;
    }
    return false;
  }, [sessionId, fetchSession]);

  return { session, isLoading, joinSlot, confirmPresence, refresh: fetchSession };
}
```

### Pattern 5: Message Display with User Attribution
**What:** Render messages with visual distinction based on which user sent them
**When to use:** Chat interface showing conversation between two users

**Example:**
```typescript
// Source: Chat UI patterns
// File: components/layout/UserPanel.tsx - Chat section

interface Message {
  id: string;
  content: string;
  side: "left" | "right";
  timestamp: number;
  fromModerator?: boolean;
}

function ChatMessage({ message, currentSide }: { message: Message; currentSide: "left" | "right" }) {
  const isOwn = message.side === currentSide;
  const isModerator = message.fromModerator;

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-lg p-3 ${
        isModerator
          ? "bg-purple-100 text-purple-900"
          : isOwn
            ? (currentSide === "left" ? "bg-blue-500 text-white" : "bg-green-500 text-white")
            : "bg-gray-100 text-gray-900"
      }`}>
        <p className="text-sm">{message.content}</p>
        <span className="text-xs opacity-70">
          {new Date(message.timestamp).toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
```

### Anti-Patterns to Avoid
- **Separate thread_id per user:** Both users must share the same `thread_id` so moderator sees full conversation and messages persist correctly
- **WebSocket for simple text chat:** SSE + POST is simpler and sufficient; WebSockets add unnecessary complexity for Phase 2
- **Client-side message history only:** Messages must flow through LangGraph so moderator has full context; don't store messages only in React state
- **Polling during active conversation:** Once session is active, rely on SSE for message delivery; polling should only be for pre-conversation session state
- **localStorage for session state:** Session state must be server-side so both users see consistent slot occupancy

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Message history persistence | Custom database schema | LangGraph checkpointer with `messagesStateReducer` | Already handles message deduplication, ordering, and persistence |
| Message ID generation | Custom incrementing IDs | LangChain message IDs (auto-generated) | `messagesStateReducer` uses IDs for updates/deduplication |
| User presence across tabs | Custom localStorage sync | Server-side session store with polling | Reliable cross-client consistency |
| SSE reconnection | Manual retry logic | Browser EventSource auto-reconnect OR existing useSSE retry | Built-in reconnection handling |

**Key insight:** LangGraph's checkpointer with `messagesStateReducer` already solves conversation persistence. The key is ensuring both users share the same `thread_id` (sessionId) so all messages flow through the same checkpoint timeline.

## Common Pitfalls

### Pitfall 1: Message Duplication
**What goes wrong:** Same message appears multiple times in UI
**Why it happens:** SSE echoes messages back to sender; if client also adds message optimistically, it appears twice
**How to avoid:** Either (a) wait for SSE confirmation before displaying, OR (b) use message IDs to deduplicate in React state
**Warning signs:** Messages double on slow connections; messages missing when connection drops

### Pitfall 2: Race Conditions in Slot Joining
**What goes wrong:** Two users try to join same slot simultaneously; both think they succeeded
**Why it happens:** Session store checked before atomic update
**How to avoid:** Use atomic check-and-set in session store; return slot state immediately after join attempt
**Warning signs:** Both users show as joined to same slot; session never advances to "confirming"

### Pitfall 3: Stale Session State
**What goes wrong:** UI shows outdated slot occupancy or presence status
**Why it happens:** Polling interval too long; no refresh after user action
**How to avoid:** Refresh session state immediately after any user action (join, confirm); use reasonable polling interval (2-5 seconds)
**Warning signs:** User clicks "Join" but slot shows empty; other user's join not visible for long time

### Pitfall 4: Lost Messages on Page Refresh
**What goes wrong:** Messages disappear when user refreshes page
**Why it happens:** Messages stored only in React state, not persisted server-side
**How to avoid:** Ensure all messages go through LangGraph (which checkpoints them); on page load, fetch message history from checkpoint
**Warning signs:** Conversation lost on refresh; users see different message histories

### Pitfall 5: Moderator Not Receiving Messages
**What goes wrong:** Supervisor doesn't have context of full conversation
**Why it happens:** Messages sent directly between users without going through graph
**How to avoid:** All messages must flow through `supervisorGraph.stream()` with shared `thread_id`; never bypass the graph
**Warning signs:** Moderator responses lack context; conversation history incomplete in moderator's view

### Pitfall 6: Session Phase Transition Timing
**What goes wrong:** Session stuck in "confirming" or jumps to "active" prematurely
**Why it happens:** Phase transition logic has race conditions or missing checks
**How to avoid:** Phase transitions should be atomic and based on complete state check (both slots filled for "confirming", both confirmed for "active")
**Warning signs:** One user sees "active" while other sees "confirming"; session never starts despite both confirming

## Code Examples

Verified patterns from official sources and research:

### Extended SSE Endpoint for Multi-User Messaging
```typescript
// Source: Extending Phase 1 pattern with multi-user support
// File: app/api/stream/route.ts

import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { HumanMessage } from "@langchain/core/messages";
import { sessionStore } from "@/lib/session/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const { message, sessionId, userId, side } = await request.json();

  // Validate session is active
  const session = sessionStore.get(sessionId);
  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }
  if (session.phase !== "active") {
    return Response.json({ error: "Session not active" }, { status: 400 });
  }

  // Validate user is in the session
  const userSlot = session.slots[side];
  if (!userSlot || userSlot.userId !== userId) {
    return Response.json({ error: "User not in session" }, { status: 403 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`)
        );

        // Create human message with user metadata
        const humanMessage = new HumanMessage({
          content: message,
          additional_kwargs: {
            userId,
            side,
            timestamp: Date.now(),
          },
        });

        // Stream through supervisor with shared thread_id = sessionId
        const streamResult = await supervisorGraph.stream(
          { messages: [humanMessage] },
          {
            streamMode: "messages",
            configurable: { thread_id: sessionId },
          }
        );

        for await (const chunk of streamResult) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "chunk", content: chunk })}\n\n`)
          );
        }

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "error", error: errorMessage })}\n\n`)
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "Content-Encoding": "none",
    },
  });
}
```

### Session API Endpoint
```typescript
// Source: Combining patterns from research
// File: app/api/session/route.ts

import { sessionStore } from "@/lib/session/store";
import { z } from "zod";

export const dynamic = "force-dynamic";

const JoinSchema = z.object({
  action: z.literal("join"),
  sessionId: z.string(),
  slot: z.enum(["left", "right"]),
  userId: z.string(),
});

const ConfirmSchema = z.object({
  action: z.literal("confirm"),
  sessionId: z.string(),
  userId: z.string(),
});

const CreateSchema = z.object({
  action: z.literal("create"),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("id");

  if (!sessionId) {
    return Response.json({ error: "Session ID required" }, { status: 400 });
  }

  const session = sessionStore.get(sessionId);
  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  // Return sanitized session state (no internal details)
  return Response.json({
    id: session.id,
    phase: session.phase,
    slots: {
      left: session.slots.left ? {
        occupied: true,
        confirmed: session.slots.left.confirmed,
      } : null,
      right: session.slots.right ? {
        occupied: true,
        confirmed: session.slots.right.confirmed,
      } : null,
    },
  });
}

export async function POST(request: Request) {
  const body = await request.json();

  // Handle create action
  if (body.action === "create") {
    const session = sessionStore.create();
    return Response.json({ sessionId: session.id });
  }

  // Handle join action
  if (body.action === "join") {
    const parsed = JoinSchema.parse(body);
    const success = sessionStore.joinSlot(parsed.sessionId, parsed.slot, parsed.userId);

    if (!success) {
      return Response.json({ error: "Could not join slot" }, { status: 400 });
    }

    const session = sessionStore.get(parsed.sessionId);
    return Response.json({ success: true, phase: session?.phase });
  }

  // Handle confirm action
  if (body.action === "confirm") {
    const parsed = ConfirmSchema.parse(body);
    const success = sessionStore.confirmPresence(parsed.sessionId, parsed.userId);

    if (!success) {
      return Response.json({ error: "Could not confirm" }, { status: 400 });
    }

    const session = sessionStore.get(parsed.sessionId);
    return Response.json({ success: true, phase: session?.phase });
  }

  return Response.json({ error: "Invalid action" }, { status: 400 });
}
```

### Fetching Message History on Load
```typescript
// Source: LangGraph persistence docs
// Pattern for loading existing conversation when user rejoins/refreshes

import { supervisorGraph } from "@/lib/langgraph/supervisor";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");

  if (!sessionId) {
    return Response.json({ error: "Session ID required" }, { status: 400 });
  }

  try {
    const config = { configurable: { thread_id: sessionId } };
    const state = await supervisorGraph.getState(config);

    if (!state.values) {
      return Response.json({ messages: [] });
    }

    // Extract messages from checkpoint state
    const messages = state.values.messages || [];

    return Response.json({
      messages: messages.map((msg: any) => ({
        id: msg.id,
        content: msg.content,
        side: msg.additional_kwargs?.side,
        timestamp: msg.additional_kwargs?.timestamp,
        type: msg._getType(),
      })),
    });
  } catch (error) {
    return Response.json({ error: "Failed to load history" }, { status: 500 });
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| WebSockets for all real-time | SSE for server-push, POST for client-send | 2024-2025 | Simpler, no protocol upgrade, works with serverless |
| Custom message history | LangGraph checkpointer with `messagesStateReducer` | LangGraph 1.0 (2025) | Automatic persistence, deduplication, ordering |
| localStorage for presence | Server-side session store | Always best practice | Consistent cross-client state |
| Polling for messages | SSE stream | SSE matured | Lower latency, less server load |

**Deprecated/outdated:**
- Custom reducers for messages array - use `messagesStateReducer` from `@langchain/langgraph`
- WebSocket-only real-time - SSE + POST pattern is simpler and sufficient for many use cases
- Client-only message state - must persist through LangGraph for moderator context

## Open Questions

Things that couldn't be fully resolved:

1. **Message broadcast to inactive SSE connections**
   - What we know: Each user opens their own SSE connection; sending a message creates a response stream for that request only
   - What's unclear: How to push messages from User A's POST to User B's existing SSE connection without WebSockets
   - Recommendation: For Phase 2, use polling for message updates OR have each user poll for new messages when not actively sending. Consider SSE broadcast pattern or WebSockets for Phase 3 if latency becomes an issue.

2. **MemorySaver limitations in production**
   - What we know: `MemorySaver` is in-memory only, lost on server restart
   - What's unclear: Exact behavior with Next.js hot reload during development
   - Recommendation: Acceptable for Phase 2 development; plan migration to `PostgresSaver` or `SqliteSaver` for production

3. **Session cleanup for abandoned sessions**
   - What we know: Sessions created but not completed will accumulate
   - What's unclear: Best timeout strategy for "waiting" and "confirming" phases
   - Recommendation: Implement TTL in session store (e.g., 30 minutes for waiting, 5 minutes for confirming); add cleanup on interval

## Sources

### Primary (HIGH confidence)
- [LangGraph Persistence Docs](https://docs.langchain.com/oss/javascript/langgraph/persistence) - Checkpointer API, thread_id usage, state retrieval
- [LangGraph Memory Docs](https://docs.langchain.com/oss/javascript/langgraph/memory) - messagesStateReducer, short-term vs long-term memory
- Phase 1 Research (`01-RESEARCH.md`) - SSE streaming pattern, supervisor setup, existing infrastructure

### Secondary (MEDIUM confidence)
- [Upstash SSE Streaming Blog](https://upstash.com/blog/sse-streaming-llm-responses) - SSE + POST pattern for chat
- [LangChain Forum - Multi-tenant threads](https://forum.langchain.com/t/best-practice-for-mapping-langgraph-threads-to-users-multi-tenant-production/2617) - thread_id with user_id patterns
- [Ably Real-time Chat with Next.js](https://ably.com/blog/realtime-chat-app-nextjs-vercel) - Presence patterns (adapted for polling)
- [Medium - Live User Presence in Next.js](https://medium.com/@divyanshsharma0631/the-whos-online-component-building-a-live-user-presence-system-in-next-js-245c7f766ae9) - Join/leave patterns

### Tertiary (LOW confidence)
- Community discussions on SSE broadcast patterns - needs validation with actual implementation
- In-memory session store patterns - may need Redis for serverless deployments

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Building on verified Phase 1 stack, LangGraph docs confirm approach
- Architecture: HIGH - SSE + POST pattern well-documented, LangGraph checkpointing verified
- Pitfalls: MEDIUM - Based on research patterns and common issues; some specific to this architecture
- Session management: MEDIUM - In-memory acceptable for development; production needs validation

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable patterns, building on Phase 1)
