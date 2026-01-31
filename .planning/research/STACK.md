# Technology Stack

**Project:** Moderator - AI-Moderated Conversation Platform
**Researched:** 2026-02-01
**Overall Confidence:** HIGH

## Executive Summary

This stack is designed for a real-time AI conversation platform where an intelligent moderator guides discussions between two participants, fact-checks claims via web search, and can intervene with audio responses. The architecture prioritizes low-latency audio streaming, parallel agent execution, and robust state management for complex multi-agent workflows.

---

## Recommended Stack

### Core Framework

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Next.js | 15.5+ | Full-stack React framework | Latest stable with Turbopack, typed routes, App Router mature. Security patches for CVE-2025-55184 and CVE-2025-55183 must be applied. | HIGH |
| React | 19.x | UI library | Next.js 15 ships with React 19 by default. React Compiler support for automatic optimizations. | HIGH |
| TypeScript | 5.x | Type safety | First-class support in Next.js 15.5 with compile-time route type safety. | HIGH |

**Rationale:** Next.js 15.5 provides the most mature App Router experience with full Turbopack compatibility. The typed routes feature catches invalid links at compile time. React 19 integration is seamless.

### Styling

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Tailwind CSS | 4.1.x | Utility-first CSS | v4 is up to 5x faster full builds, 100x faster incremental. Built on modern CSS features (cascade layers, @property, color-mix). Zero config with automatic content detection. | HIGH |

**Rationale:** Tailwind v4 is a complete rewrite optimized for performance. The simplified installation (single CSS import, no config file required) and Vite plugin integration make it the clear choice. Browser support: Safari 16.4+, Chrome 111+, Firefox 128+.

### AI Orchestration

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @langchain/langgraph | 1.1.x | Multi-agent orchestration | Parallel execution via subgraphs, human-in-the-loop with `interrupt()`, durable execution with checkpointing. Used by Replit, Uber, LinkedIn. | HIGH |
| @langchain/core | 1.x | Base abstractions | Required peer dependency. Provides Message types, tool abstractions. | HIGH |
| @langchain/anthropic | latest | Claude integration | For main moderator LLM (Claude 3.5 Sonnet recommended for speed/quality balance). | MEDIUM |
| @langchain/openai | latest | OpenAI fallback | Optional fallback provider for redundancy. | MEDIUM |

**Rationale:** LangGraph 1.0+ provides:
- **Parallel execution**: Multiple sub-agents (fact-checker, research, flow analysis) run simultaneously via subgraphs
- **Human-in-the-loop**: The `interrupt()` function pauses the graph for moderator interventions (muting, redirecting)
- **Durable execution**: Checkpointing persists state, allowing workflows to pause and resume across failures
- **Streaming**: Built-in SSE support via `astream_events()` for real-time UI updates

### Web Search / Fact-Checking

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @langchain/tavily | 0.2.x | Real-time web search | Built specifically for AI agents. Includes TavilySearch, TavilyCrawl, TavilyMap. LangChain-native integration. | HIGH |

**Rationale:** Tavily is purpose-built for LLM fact-checking with real-time, accurate results. The `langchain-tavily` package (v0.2.17 as of Jan 2026) provides direct tool binding for LangGraph agents. Supports time-range filtering for recency, domain inclusion/exclusion for source control.

### Audio / Text-to-Speech

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| @elevenlabs/elevenlabs-js | 2.31.x | Audio synthesis API | Official SDK. Deprecated `elevenlabs` package - use this one. | HIGH |
| @elevenlabs/react | latest | React integration | `useConversation` hook for WebRTC-based real-time audio. Handles microphone, streaming, session management. | HIGH |
| @elevenlabs/client | 0.13.x | Agent client | SDK for ElevenLabs Conversational AI agents. | MEDIUM |

**ElevenLabs Conversational AI 2.0 Features (Jan 2026):**
- Natural turn-taking for conversation flow
- Automatic language detection
- Built-in RAG for knowledge base retrieval
- Multimodality (text + voice in same interaction)
- WebRTC via LiveKit under the hood

**Latency Optimization:**
- Use `chunk_length_schedule` parameter to balance quality vs. latency
- Use Premade or Synthetic voices (not Professional Voice Clones) for lowest latency
- European customers: EU region for 150-200ms TTFB
- Use `flush: true` to force immediate audio generation
- Keep WebSocket alive with single space character to avoid 20-second timeout

### Real-Time Communication

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Socket.io | 4.8.x | Bi-directional real-time | Proven, mature. Required for participant-to-participant and moderator broadcast. Custom server setup required with Next.js. | HIGH |
| Custom Next.js Server | - | WebSocket hosting | Next.js App Router doesn't natively support WebSocket upgrade. Custom server required. | HIGH |

**Critical Decision: Why Socket.io over SSE**

For this application, **Socket.io is required** because:

1. **Bi-directional communication needed**: Participants send messages TO the moderator, moderator sends TO participants. SSE is server-to-client only.
2. **Muting participants**: Moderator must send control messages to specific participants
3. **Room management**: Socket.io rooms handle conversation isolation naturally
4. **Reconnection handling**: Built-in reconnection with state recovery

**However, SSE is appropriate for:**
- LangGraph agent streaming (agent output TO client)
- Read-only dashboards
- Progress notifications

**Architecture: Hybrid approach**
- Socket.io for participant communication (chat, muting, interventions)
- LangGraph SSE for agent response streaming

**Deployment Note:** Vercel serverless does NOT support WebSockets. Deploy to:
- Railway, Render, or Fly.io (custom server support)
- Self-hosted with PM2
- AWS EC2/ECS with ALB

### State Management

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Zustand | 5.x | Global app state | Minimal boilerplate (~3KB), middleware support, Redux DevTools compatible. Better for interconnected state like conversation history, moderator state. | HIGH |
| Jotai | 2.x | Fine-grained reactive state | Optional: Use for UI state that needs minimal re-renders (audio level indicators, typing indicators). | MEDIUM |

**Rationale:** Both libraries are created by the same developer (Daishi Kato). Use Zustand for:
- Conversation state
- Participant list
- Moderator intervention history

Use Jotai for (optional):
- Real-time audio level meters
- Typing indicators
- Fine-grained UI animations

Most projects can use Zustand alone. Add Jotai only if performance profiling shows re-render issues.

### Database (Persistence)

| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|------------|
| Supabase | latest | PostgreSQL + Auth + Realtime | Managed Postgres, built-in auth, realtime subscriptions. Pairs well with Next.js. | MEDIUM |
| Prisma | 6.x | Type-safe ORM | TypeScript-first, migrations, introspection. | HIGH |

**Alternative:** If self-hosting preferred, use PostgreSQL directly with Prisma.

**LangGraph Checkpointing:** LangGraph can use PostgreSQL as a checkpoint store for durable execution. Configure with `@langchain/langgraph-checkpoint-postgres`.

---

## What NOT to Use (Anti-Recommendations)

| Technology | Why Avoid | Use Instead |
|------------|-----------|-------------|
| `elevenlabs` npm package | Deprecated. Moved to @elevenlabs/elevenlabs-js | @elevenlabs/elevenlabs-js |
| `@11labs/client` | No longer maintained | @elevenlabs/client |
| `elevenlabs-node` | Community package, 2+ years old | @elevenlabs/elevenlabs-js |
| Next.js on Vercel with WebSockets | Serverless doesn't support persistent connections | Railway, Render, Fly.io |
| SSE alone for this app | Cannot send messages from client to server | Socket.io + SSE hybrid |
| LangChain agents (legacy) | LangGraph is the current approach | LangGraph |
| Manual DB writes in LangGraph nodes | Breaks replay semantics, duplicates effort | Let checkpointer handle persistence |
| Large monolithic LangGraph nodes | Failures mean re-executing entire node | Small, focused nodes for better checkpointing |
| Tailwind v3 | v4 is stable, much faster, modern CSS | Tailwind v4 |
| Professional Voice Clones for low-latency | Highest latency of all voice types | Premade or Synthetic voices |

---

## LangGraph Patterns for This Project

### Recommended Architecture: Supervisor with Parallel Sub-Agents

```
                    ┌─────────────────────┐
                    │   Orchestrator      │
                    │   (Supervisor)      │
                    └──────────┬──────────┘
                               │
           ┌───────────────────┼───────────────────┐
           │                   │                   │
           ▼                   ▼                   ▼
    ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
    │ Fact-Checker │   │  Researcher  │   │ Flow Analyst │
    │  (Subgraph)  │   │  (Subgraph)  │   │  (Subgraph)  │
    └──────────────┘   └──────────────┘   └──────────────┘
           │                   │                   │
           └───────────────────┴───────────────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │  Intervention Node  │
                    │  (Human-in-Loop)    │
                    └─────────────────────┘
```

### Key Patterns

**1. Parallel Execution via Subgraphs**
```typescript
// Define parallel edges - all run simultaneously
builder.addEdge("orchestrator", ["fact_checker", "researcher", "flow_analyst"]);
// Sync point - wait for all before intervention decision
builder.addEdge(["fact_checker", "researcher", "flow_analyst"], "intervention_decision");
```

**2. Human-in-the-Loop with interrupt()**
```typescript
import { interrupt } from "@langchain/langgraph";

function interventionNode(state: State) {
  if (state.shouldIntervene) {
    const humanDecision = interrupt({
      type: "intervention_required",
      reason: state.interventionReason,
      suggestedAction: state.suggestedAction
    });
    return { moderatorAction: humanDecision };
  }
  return state;
}
```

**3. Streaming with astream_events()**
```typescript
for await (const event of graph.astream_events(input, { streamMode: "messages-tuple" })) {
  // Send to client via SSE
  response.write(`data: ${JSON.stringify(event)}\n\n`);
}
```

### Anti-Patterns to Avoid

1. **State Mutation**: Treat state as immutable. Return new state objects.
2. **Blocking in Nodes**: Use async/await, don't block the event loop.
3. **Hidden Tool Calls**: Make LLM tool calls explicit nodes for visibility.
4. **Manual Persistence**: Let LangGraph checkpointer handle it.
5. **Large Nodes**: Small nodes = more checkpoints = less re-work on failure.

---

## Installation Commands

```bash
# Core framework
npm install next@latest react@latest react-dom@latest

# Styling
npm install tailwindcss@latest

# AI orchestration
npm install @langchain/langgraph @langchain/core @langchain/anthropic

# Web search
npm install @langchain/tavily

# Audio
npm install @elevenlabs/elevenlabs-js @elevenlabs/react

# Real-time
npm install socket.io socket.io-client

# State management
npm install zustand

# Database (optional)
npm install @prisma/client prisma @langchain/langgraph-checkpoint-postgres

# Dev dependencies
npm install -D typescript @types/node @types/react @types/react-dom
```

---

## Environment Variables

```env
# AI
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...  # Optional fallback

# Web Search
TAVILY_API_KEY=tvly-...

# Audio
ELEVENLABS_API_KEY=...

# Database
DATABASE_URL=postgresql://...

# App
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
```

---

## Deployment Considerations

| Platform | WebSocket Support | Recommended For |
|----------|-------------------|-----------------|
| Railway | Yes | Primary recommendation |
| Render | Yes | Good alternative |
| Fly.io | Yes | Edge deployment |
| Vercel | No (serverless) | NOT recommended for this app |
| AWS EC2 | Yes | Enterprise/self-hosted |

---

## Sources

### Official Documentation (HIGH confidence)
- [Next.js 15.5 Blog](https://nextjs.org/blog/next-15-5)
- [LangGraph Documentation](https://docs.langchain.com/oss/javascript/langgraph/overview)
- [ElevenLabs Conversational AI 2.0](https://elevenlabs.io/blog/conversational-ai-2-0)
- [ElevenLabs React SDK](https://elevenlabs.io/docs/agents-platform/libraries/react)
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization)
- [Tailwind CSS v4.0](https://tailwindcss.com/blog/tailwindcss-v4)
- [Socket.io Next.js Guide](https://socket.io/how-to/use-with-nextjs)
- [LangChain Tavily Integration](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search)

### npm Registry (HIGH confidence)
- [@langchain/langgraph](https://www.npmjs.com/package/@langchain/langgraph) - v1.1.0 (Jan 2026)
- [@elevenlabs/elevenlabs-js](https://www.npmjs.com/package/@elevenlabs/elevenlabs-js) - v2.31.0 (Jan 2026)
- [tailwindcss](https://www.npmjs.com/package/tailwindcss) - v4.1.18 (Jan 2026)

### Architecture Guides (MEDIUM confidence)
- [LangGraph Multi-Agent Orchestration](https://latenode.com/blog/ai-frameworks-technical-infrastructure/langgraph-multi-agent-orchestration/)
- [LangGraph interrupt() for Human-in-the-Loop](https://www.blog.langchain.com/making-it-easier-to-build-human-in-the-loop-agents-with-interrupt/)
- [Server-Sent Events vs WebSockets 2026](https://www.nimbleway.com/blog/server-sent-events-vs-websockets-what-is-the-difference-2026-guide)
- [LiveKit Documentation](https://docs.livekit.io/home/quickstarts/nextjs/)

### Community Patterns (MEDIUM confidence)
- [LangGraph Patterns and Conventions](https://www.prasanna.dev/posts/langgraph-patterns-and-conventions)
- [Zustand vs Jotai Comparison](https://zustand.docs.pmnd.rs/getting-started/comparison)
