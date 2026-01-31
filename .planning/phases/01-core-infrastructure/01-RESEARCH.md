# Phase 1: Core Infrastructure - Research

**Researched:** 2026-02-01
**Domain:** Next.js + LangGraph.js + SSE Streaming + Three-Panel UI
**Confidence:** HIGH

## Summary

This research covers the foundation layer for the Moderator AI platform: a Next.js 15.5 application with Tailwind CSS 4.1, a LangGraph.js supervisor skeleton, and SSE streaming for real-time agent responses. The three-panel UI layout (User A | Moderator | User B) uses CSS Grid for structure with a centered silhouette placeholder for the moderator.

The standard approach is well-established:
- **Next.js 15.5** with App Router provides the full-stack framework with typed routes and Turbopack
- **Tailwind CSS 4.1** offers zero-config styling with modern CSS features
- **LangGraph.js** with `@langchain/langgraph-supervisor` enables hierarchical multi-agent orchestration
- **SSE via ReadableStream** in Next.js Route Handlers enables real-time streaming to the frontend

**Primary recommendation:** Use `create-next-app` with default options (TypeScript, Tailwind, App Router enabled), add LangGraph supervisor package, implement SSE streaming via ReadableStream in a POST route handler.

## Standard Stack

The established libraries/tools for this phase:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 15.5+ | Full-stack React framework | Latest stable with Turbopack, App Router mature, typed routes |
| React | 19.x | UI library | Ships with Next.js 15, React Compiler support |
| TypeScript | 5.x | Type safety | First-class Next.js support, compile-time route safety |
| Tailwind CSS | 4.1.x | Utility-first CSS | 5x faster builds, zero-config, modern CSS features |

### LangGraph Stack
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @langchain/langgraph | 1.1.x | Graph-based agent orchestration | StateGraph, streaming, checkpointing |
| @langchain/langgraph-supervisor | latest | Supervisor pattern | Pre-built hierarchical multi-agent coordination |
| @langchain/core | 1.x | Base abstractions | Required peer dependency, Message types |
| @langchain/anthropic | latest | Claude LLM integration | Primary LLM provider for moderator |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @tailwindcss/postcss | latest | PostCSS integration | Required for Next.js Tailwind v4 setup |
| zod | 4.x | Schema validation | State schema definition, API validation |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| @langchain/langgraph-supervisor | Manual StateGraph | More control but more code; supervisor package handles common patterns |
| SSE | WebSocket | WebSocket needed for bidirectional; SSE sufficient for server-to-client streaming |
| Tailwind v4 | Tailwind v3 | v3 works but v4 is faster and uses modern CSS; stick with v4 |

**Installation:**
```bash
# Create Next.js app with defaults (TypeScript, Tailwind, App Router)
npx create-next-app@latest moderator --yes
cd moderator

# Install LangGraph stack
npm install @langchain/langgraph @langchain/langgraph-supervisor @langchain/core @langchain/anthropic

# Install validation
npm install zod
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── app/
│   ├── api/
│   │   └── stream/
│   │       └── route.ts       # SSE streaming endpoint
│   ├── layout.tsx             # Root layout with three-panel structure
│   ├── page.tsx               # Home page
│   └── globals.css            # Tailwind import
├── components/
│   ├── layout/
│   │   ├── ThreePanelLayout.tsx  # Grid container
│   │   ├── UserPanel.tsx         # Left/Right user panels
│   │   └── ModeratorPanel.tsx    # Center panel with silhouette
│   └── ui/
│       └── ModeratorSilhouette.tsx  # SVG silhouette component
├── lib/
│   ├── langgraph/
│   │   ├── supervisor.ts      # Supervisor graph definition
│   │   ├── state.ts           # State schema with Annotation
│   │   └── nodes/
│   │       └── moderator.ts   # Moderator node (placeholder)
│   └── types.ts               # Shared TypeScript types
└── hooks/
    └── useSSE.ts              # Client-side SSE hook
```

### Pattern 1: LangGraph State Schema with Annotation
**What:** Define typed state using LangGraph's Annotation system with reducers for proper state updates
**When to use:** Every LangGraph graph needs a state schema

**Example:**
```typescript
// Source: https://langchain-ai.github.io/langgraphjs/reference/classes/langgraph.StateGraph.html
import { Annotation, StateGraph } from "@langchain/langgraph";
import type { BaseMessage } from "@langchain/core/messages";

const ModeratorState = Annotation.Root({
  // Messages use a reducer to append, not overwrite
  messages: Annotation<BaseMessage[]>({
    reducer: (left, right) => {
      if (Array.isArray(right)) return left.concat(right);
      return left.concat([right]);
    },
    default: () => [],
  }),
  // Simple values overwrite by default
  sessionId: Annotation<string>,
  phase: Annotation<"idle" | "active" | "ended">({
    default: () => "idle",
  }),
});

const graph = new StateGraph(ModeratorState);
```

### Pattern 2: Supervisor with createSupervisor
**What:** Use the pre-built supervisor factory for hierarchical agent coordination
**When to use:** When orchestrating multiple specialized agents

**Example:**
```typescript
// Source: https://www.npmjs.com/package/@langchain/langgraph-supervisor
import { ChatAnthropic } from "@langchain/anthropic";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { createReactAgent } from "@langchain/langgraph/prebuilt";

const model = new ChatAnthropic({ modelName: "claude-sonnet-4-20250514" });

// For Phase 1, create a minimal supervisor with placeholder agents
const workflow = createSupervisor({
  agents: [], // Empty for now, agents added in later phases
  llm: model,
  prompt: "You are a conversation moderator. For now, acknowledge messages and maintain neutrality.",
});

const app = workflow.compile();
```

### Pattern 3: SSE Streaming in Next.js Route Handler
**What:** Use ReadableStream with proper headers for Server-Sent Events
**When to use:** Streaming LangGraph responses to the frontend

**Example:**
```typescript
// Source: https://upstash.com/blog/sse-streaming-llm-responses
// File: app/api/stream/route.ts
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const { message, threadId } = await request.json();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Stream from LangGraph
        for await (const chunk of await graph.stream(
          { messages: [{ role: "user", content: message }] },
          {
            streamMode: "messages",
            configurable: { thread_id: threadId }
          }
        )) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)
          );
        }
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

### Pattern 4: Three-Panel CSS Grid Layout
**What:** Use CSS Grid for the three-column layout with Tailwind
**When to use:** Main application layout

**Example:**
```tsx
// Source: https://matthewjamestaylor.com/3-column-layouts
// File: components/layout/ThreePanelLayout.tsx
export function ThreePanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] min-h-screen gap-4 p-4">
      {children}
    </div>
  );
}

// Usage in page.tsx
<ThreePanelLayout>
  <UserPanel side="left" />
  <ModeratorPanel />
  <UserPanel side="right" />
</ThreePanelLayout>
```

### Pattern 5: Moderator Silhouette Placeholder
**What:** SVG-based silhouette that is clearly non-human
**When to use:** Center panel moderator representation

**Example:**
```tsx
// Source: https://flowbite.com/docs/components/avatar/
// File: components/ui/ModeratorSilhouette.tsx
export function ModeratorSilhouette() {
  return (
    <div className="flex flex-col items-center justify-center h-full">
      <div className="relative w-32 h-32 overflow-hidden bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full">
        {/* Abstract non-human silhouette - geometric or AI-themed */}
        <svg
          className="absolute w-full h-full text-white/80"
          viewBox="0 0 100 100"
          fill="currentColor"
        >
          {/* Geometric pattern suggesting AI presence */}
          <circle cx="50" cy="35" r="12" />
          <polygon points="50,55 30,85 70,85" />
          <circle cx="35" cy="30" r="4" className="opacity-60" />
          <circle cx="65" cy="30" r="4" className="opacity-60" />
        </svg>
      </div>
      <span className="mt-4 text-lg font-medium text-gray-600">Moderator</span>
    </div>
  );
}
```

### Anti-Patterns to Avoid
- **Blocking SSE with await before Response:** Return the Response immediately with the stream; don't await the full stream before returning
- **Missing route configuration:** Always add `export const dynamic = "force-dynamic"` and `export const runtime = "nodejs"` to streaming routes
- **State mutation in LangGraph nodes:** Treat state as immutable; return new state objects
- **Monolithic supervisor node:** Even for Phase 1, structure the graph with separate nodes for future expansion
- **Using deprecated LangGraph APIs:** Use `addEdge(START, node)` not `setEntryPoint(node)`

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Multi-agent coordination | Custom routing logic | @langchain/langgraph-supervisor | Handles handoffs, message history, tool-based routing |
| SSE parsing on client | Manual string parsing | EventSource API or fetch + TextDecoderStream | Browser handles reconnection, proper parsing |
| State management with reducers | Custom merge logic | LangGraph Annotation with reducer | Type-safe, tested, handles edge cases |
| CSS Grid responsive layout | Custom media queries | Tailwind responsive prefixes (md:, lg:) | Consistent breakpoints, less code |
| Silhouette placeholder | Custom SVG | Heroicons or Lucide icons | Consistent styling, accessibility |

**Key insight:** LangGraph and Next.js have mature patterns for agent orchestration and streaming. Custom solutions introduce bugs in state merging, stream handling, and reconnection logic.

## Common Pitfalls

### Pitfall 1: SSE Buffering in Next.js
**What goes wrong:** All chunks arrive at once after stream completes instead of incrementally
**Why it happens:** Next.js buffers the response if the route handler awaits before returning
**How to avoid:** Return the Response with ReadableStream immediately; don't await operations before the return statement
**Warning signs:** Client receives all data in one burst; no progressive updates

### Pitfall 2: Missing Stream Mode Configuration
**What goes wrong:** LangGraph stream returns full state objects instead of token-by-token updates
**Why it happens:** Default streamMode is "values" (full state); "messages" mode needed for token streaming
**How to avoid:** Explicitly set `streamMode: "messages"` when calling graph.stream()
**Warning signs:** Large JSON objects in SSE instead of small token chunks

### Pitfall 3: State Schema Without Reducers
**What goes wrong:** Messages array gets overwritten instead of appended
**Why it happens:** Default Annotation behavior overwrites; messages need append reducer
**How to avoid:** Use `Annotation<BaseMessage[]>({ reducer: ... })` for arrays that should append
**Warning signs:** Only latest message visible; conversation history lost

### Pitfall 4: SSE Connection Timeout
**What goes wrong:** Stream disconnects after ~30 seconds of silence
**Why it happens:** Server/proxy timeouts on idle connections
**How to avoid:** Send periodic heartbeat comments (`: heartbeat\n\n`) or keep responses flowing
**Warning signs:** Partial responses; connection drops mid-stream

### Pitfall 5: Tailwind v4 PostCSS Misconfiguration
**What goes wrong:** Tailwind classes not applied; unstyled output
**Why it happens:** Using wrong plugin name or config format
**How to avoid:** Use `@tailwindcss/postcss` in postcss.config.mjs, not old `tailwindcss` plugin
**Warning signs:** Build succeeds but styles missing; console warnings about unrecognized classes

## Code Examples

Verified patterns from official sources:

### SSE Client Hook
```typescript
// Source: https://upstash.com/blog/sse-streaming-llm-responses
// File: hooks/useSSE.ts
"use client";
import { useState, useCallback } from "react";

export function useSSE() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [chunks, setChunks] = useState<string[]>([]);

  const stream = useCallback(async (message: string, threadId: string) => {
    setIsStreaming(true);
    setChunks([]);

    const response = await fetch("/api/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, threadId }),
    });

    if (!response.body) {
      setIsStreaming(false);
      return;
    }

    const reader = response.body
      .pipeThrough(new TextDecoderStream())
      .getReader();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      // Parse SSE format: "data: {...}\n\n"
      const lines = value.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6);
          if (data.trim()) {
            setChunks((prev) => [...prev, data]);
          }
        }
      }
    }

    setIsStreaming(false);
  }, []);

  return { stream, chunks, isStreaming };
}
```

### Minimal LangGraph Supervisor Setup
```typescript
// Source: https://www.npmjs.com/package/@langchain/langgraph-supervisor
// File: lib/langgraph/supervisor.ts
import { ChatAnthropic } from "@langchain/anthropic";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { MemorySaver } from "@langchain/langgraph";

const model = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.7,
});

// Phase 1: Minimal supervisor without sub-agents
// Sub-agents will be added in later phases
const workflow = createSupervisor({
  agents: [],
  llm: model,
  prompt: `You are an AI conversation moderator. Your role is to:
1. Acknowledge messages neutrally
2. Maintain a balanced perspective
3. Prepare to facilitate discussion between two parties

For now, simply respond to confirm you received the message.`,
});

// Compile with checkpointing for session persistence
const checkpointer = new MemorySaver();
export const supervisorGraph = workflow.compile({
  checkpointer,
});
```

### PostCSS Configuration for Tailwind v4
```javascript
// Source: https://tailwindcss.com/docs/installation/framework-guides/nextjs
// File: postcss.config.mjs
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
export default config;
```

### Root Layout with Tailwind
```tsx
// File: app/layout.tsx
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 antialiased">
        {children}
      </body>
    </html>
  );
}
```

### globals.css for Tailwind v4
```css
/* File: app/globals.css */
@import "tailwindcss";
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Tailwind v3 directives (@tailwind base;) | @import "tailwindcss" | Tailwind v4 (2025) | Simpler setup, faster builds |
| LangChain agents | LangGraph StateGraph | LangGraph 1.0 (2025) | Better state management, streaming |
| setEntryPoint/setFinishPoint | addEdge(START, ...) / addEdge(..., END) | LangGraph 1.0 | Clearer API, deprecated old methods |
| Manual agent routing | createSupervisor | langgraph-supervisor lib | Less boilerplate, built-in patterns |
| tailwindcss PostCSS plugin | @tailwindcss/postcss | Tailwind v4 | New plugin name, modern features |

**Deprecated/outdated:**
- `tailwindcss` PostCSS plugin - use `@tailwindcss/postcss` for v4
- `setEntryPoint()` / `setFinishPoint()` in LangGraph - use `addEdge(START, ...)` and `addEdge(..., END)`
- Direct `@tailwind base; @tailwind components; @tailwind utilities;` - use `@import "tailwindcss"`

## Open Questions

Things that couldn't be fully resolved:

1. **Optimal thread_id strategy for sessions**
   - What we know: LangGraph uses configurable.thread_id for checkpointing
   - What's unclear: Best practice for generating/storing thread IDs in Next.js sessions
   - Recommendation: Use UUID v4 for thread_id, store in React state initially; add persistence in later phase

2. **Silhouette design specifics**
   - What we know: Must be "clearly non-human" per requirements
   - What's unclear: Exact visual design preferences
   - Recommendation: Start with geometric/abstract AI-themed SVG; iterate based on feedback

3. **SSE vs useStream hook**
   - What we know: @langchain/langgraph-sdk provides useStream hook; known issues with Next.js proxy
   - What's unclear: Whether useStream works reliably with App Router in current versions
   - Recommendation: Use custom SSE implementation for Phase 1; evaluate useStream for later phases

## Sources

### Primary (HIGH confidence)
- [Next.js 15.5 Installation Docs](https://nextjs.org/docs/getting-started/installation) - Project setup, App Router structure
- [Tailwind CSS v4 Next.js Guide](https://tailwindcss.com/docs/installation/framework-guides/nextjs) - PostCSS configuration
- [LangGraph.js Overview](https://docs.langchain.com/oss/javascript/langgraph/overview) - Installation, core concepts
- [LangGraph.js Streaming Docs](https://docs.langchain.com/oss/javascript/langgraph/streaming) - Stream modes, SSE patterns
- [LangGraph StateGraph API](https://langchain-ai.github.io/langgraphjs/reference/classes/langgraph.StateGraph.html) - Annotation, compile options
- [@langchain/langgraph-supervisor npm](https://www.npmjs.com/package/@langchain/langgraph-supervisor) - Supervisor factory API

### Secondary (MEDIUM confidence)
- [Upstash SSE Streaming Blog](https://upstash.com/blog/sse-streaming-llm-responses) - SSE implementation patterns for Next.js
- [LangChain Next.js Template](https://github.com/langchain-ai/langchain-nextjs-template) - Reference architecture
- [Holy Grail Layout Guide](https://matthewjamestaylor.com/3-column-layouts) - Three-column CSS patterns
- [Flowbite Avatar Components](https://flowbite.com/docs/components/avatar/) - Silhouette placeholder patterns

### Tertiary (LOW confidence)
- Community discussions on useStream hook issues - needs validation with current versions
- Specific latency numbers for SSE vs WebSocket - varies by deployment

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official docs verified for Next.js 15.5, Tailwind v4, LangGraph.js
- Architecture: HIGH - Patterns from official LangGraph docs and npm package examples
- Pitfalls: MEDIUM - Compiled from multiple community sources, some verified with docs

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable technologies)
