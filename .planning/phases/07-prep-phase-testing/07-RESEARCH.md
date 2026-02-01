# Phase 7: Prep Phase & Testing - Research

**Researched:** 2026-02-01
**Domain:** Session preparation UI, research agents, debate simulation, phase transitions
**Confidence:** HIGH

## Summary

Phase 7 adds topic submission before session start, research capabilities during preparation, and a test button for political debate simulation. The existing codebase already has a **comprehensive simulation infrastructure** (`src/lib/simulation/`) with speaker agents, orchestration, and SSE streaming - the "political debate" test button can leverage this directly rather than building from scratch.

The session store already supports topics (`session.topics`, `setTopics()`) and introduction generation that references topics. The gap is adding topic input UI in the prep phase, a "prep" session phase for research, and wiring research results into the moderator's context.

For research agents, **@langchain/tavily** provides the recommended Tavily integration with `TavilySearch` tool. This can be composed with the existing LangGraph supervisor pattern to gather background information during the prep phase.

**Primary recommendation:** Extend the existing session lifecycle (waiting -> confirming -> active) to include a "prep" phase between confirming and active, where topic research runs asynchronously. Leverage the existing simulation infrastructure for the debate test button.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @langchain/tavily | ^0.1.5 | Web search for topic research | Official LangChain integration for Tavily AI search engine |
| react-textarea-list | ^2.0.0 | Bullet-point topic input | TypeScript-first, supports list output, standard textarea props |
| @langchain/langgraph | ^1.1.2 | Research agent orchestration | Already in use, supports tool calling agents |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| zod | ^4.3.6 | Topic validation schemas | Already in codebase, validate topic arrays |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| react-textarea-list | Custom textarea component | Custom gives more control but react-textarea-list is well-maintained and TypeScript-ready |
| @langchain/tavily | Custom fetch to Tavily API | Direct API simpler but loses LangChain tool integration |

**Installation:**
```bash
npm install @langchain/tavily react-textarea-list
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   ├── session/
│   │   ├── store.ts         # Add prep phase + research state
│   │   └── types.ts         # Add PrepPhase, ResearchResult types
│   └── research/
│       ├── topicResearcher.ts  # Tavily-based research agent
│       └── types.ts            # ResearchResult, TopicContext
├── components/
│   └── layout/
│       └── UserPanel.tsx    # Add topic input in confirming phase
└── app/
    └── api/
        └── session/
            └── route.ts     # Add setTopics action
```

### Pattern 1: Session Phase Extension

**What:** Extend session phases to include prep phase for research
**When to use:** When processing must happen between user confirmation and session start
**Example:**
```typescript
// Source: Existing codebase pattern (src/lib/session/types.ts)
export type SessionPhase =
  | "waiting"     // Waiting for users to join
  | "confirming"  // Both joined, waiting for confirmation + topic input
  | "prep"        // NEW: Both confirmed, research running
  | "active"      // Session in progress
  | "ended";      // Session concluded

// In session store confirmPresence():
if (session.phase === "confirming" && bothConfirmed) {
  session.phase = "prep";
  // Trigger async research
  void this.runTopicResearch(sessionId, session.topics || []);
}
```

### Pattern 2: Topic Input During Confirmation

**What:** Allow topic entry before confirming presence
**When to use:** When user context needs to be gathered pre-session
**Example:**
```typescript
// In UserPanel, show topic input during confirming phase for current user
if (sessionPhase === "confirming" && isCurrentUserSlot && !slotState?.confirmed) {
  return (
    <div>
      <TextareaUL
        bulletChar="- "
        placeholder="Enter discussion topics..."
        onChange={(topics: string[]) => setLocalTopics(topics)}
        listOutput={true}
      />
      <button onClick={handleConfirmWithTopics}>
        Ready to Start
      </button>
    </div>
  );
}
```

### Pattern 3: Research Agent with Tavily

**What:** LangChain tool-calling agent for web research
**When to use:** When gathering background context from web sources
**Example:**
```typescript
// Source: @langchain/tavily docs
import { TavilySearch } from "@langchain/tavily";
import { ChatAnthropic } from "@langchain/anthropic";

const searchTool = new TavilySearch({
  maxResults: 5,
  searchDepth: "advanced",
  includeAnswer: true,
});

// Simple invocation for topic research
async function researchTopic(topic: string): Promise<ResearchResult> {
  const results = await searchTool.invoke({
    query: `background information and key facts about: ${topic}`,
  });
  return {
    topic,
    results: JSON.parse(results),
    timestamp: Date.now(),
  };
}
```

### Pattern 4: Context Injection for Moderator

**What:** Pass research results to moderator via system message augmentation
**When to use:** When agent needs pre-session context
**Example:**
```typescript
// Source: LangChain context engineering docs
// In moderatorAgent.ts generateModeratorIntroduction()

const researchContext = session.researchResults
  ? formatResearchForContext(session.researchResults)
  : "";

const systemPrompt = `You are an AI moderator...
${researchContext ? `\n\nBackground research on discussion topics:\n${researchContext}` : ""}`;
```

### Anti-Patterns to Avoid
- **Blocking confirmation on research:** Don't prevent users from confirming while research runs - research should be async
- **Storing full search results:** Don't store raw Tavily responses - extract and summarize key facts
- **Coupling simulation to main session:** Don't reuse session store for simulation - they have different lifecycles (already separated)

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Web search | Custom fetch wrapper | @langchain/tavily TavilySearch | Handles rate limits, formats results for LLMs |
| Bullet input | Custom line splitting | react-textarea-list TextareaUL | Handles bullet characters, Enter key, edge cases |
| Debate simulation | New agent system | Existing src/lib/simulation/ | Already built with speaker agents, orchestration, SSE |

**Key insight:** The simulation infrastructure is already comprehensive (speaker agents, moderator, burst-based SSE streaming). Phase 7's "test button" is primarily UI work to expose it, not new backend logic.

## Common Pitfalls

### Pitfall 1: Blocking User Flow on Research
**What goes wrong:** Users stuck waiting for research to complete before session starts
**Why it happens:** Treating research as synchronous prerequisite
**How to avoid:** Research runs during "prep" phase with progress indicator; session starts when research completes OR times out
**Warning signs:** Confirm button disabled while "researching..."

### Pitfall 2: Research Context Overflow
**What goes wrong:** Research results blow up LLM context window
**Why it happens:** Storing full Tavily responses with raw content
**How to avoid:** Extract key facts, limit to 3-5 bullet points per topic, set max character limit
**Warning signs:** Moderator responses become slow or truncated

### Pitfall 3: Topics Not Reaching Moderator
**What goes wrong:** User enters topics but moderator introduction is generic
**Why it happens:** Race condition - introduction generates before topics are set
**How to avoid:** Topics must be set BEFORE confirmPresence transitions to active
**Warning signs:** Generic introduction despite topics entered

### Pitfall 4: Simulation State Confusion
**What goes wrong:** Test simulation interferes with real session state
**Why it happens:** Reusing session store or hooks for simulation
**How to avoid:** Already solved - use separate `simulationStore` and `useSimulation` hook
**Warning signs:** Messages appearing in wrong panel

## Code Examples

Verified patterns from official sources and existing codebase:

### Tavily Search Tool Setup
```typescript
// Source: @langchain/tavily npm docs
import { TavilySearch } from "@langchain/tavily";

// Environment: TAVILY_API_KEY must be set
const tavilyTool = new TavilySearch({
  maxResults: 3,
  searchDepth: "basic", // "basic" or "advanced"
  topic: "general",     // "general" or "news"
  includeAnswer: true,  // Include AI-generated answer summary
});

// Invoke for research
const results = await tavilyTool.invoke({
  query: "immigration policy debate key arguments 2026",
});
```

### Bullet Point Input with react-textarea-list
```typescript
// Source: react-textarea-list GitHub README
import { TextareaUL } from "react-textarea-list";

function TopicInput({ onTopicsChange }) {
  return (
    <TextareaUL
      bulletChar="- "
      placeholder="Enter topics for discussion..."
      onChange={(topics: string[]) => onTopicsChange(topics)}
      listOutput={true}
      style={{ minHeight: "100px" }}
    />
  );
}
```

### Existing Simulation Integration Point
```typescript
// Source: src/lib/simulation/types.ts (existing)
export interface SimulationConfig {
  topics: string[];
  speakerA: SpeakerConfig;  // { name, characteristics }
  speakerB: SpeakerConfig;
}

// Political debate presets can be defined:
const POLITICAL_DEBATE_CONFIG: SimulationConfig = {
  topics: ["Healthcare policy", "Immigration reform", "Economic inequality"],
  speakerA: {
    name: "Progressive Advocate",
    characteristics: "Progressive viewpoint, emphasizes social programs and equality...",
  },
  speakerB: {
    name: "Conservative Advocate",
    characteristics: "Conservative viewpoint, emphasizes fiscal responsibility...",
  },
};
```

### Session Store Topic Extension
```typescript
// Source: src/lib/session/store.ts (existing method)
setTopics(sessionId: string, topics: string[]): boolean {
  const session = this.sessions.get(sessionId);
  if (!session) return false;
  session.topics = topics;
  return true;
}

// NEW: Add research results storage
interface Session {
  // ... existing fields
  topics?: string[];
  researchResults?: ResearchResult[];
  researchStatus?: "pending" | "running" | "complete" | "failed";
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| @langchain/community TavilySearchResults | @langchain/tavily TavilySearch | 2025 | New package, old one deprecated |
| Single-shot dialogue generation | Multi-turn agent simulation | 2025-2026 | More realistic conversations |
| Pre-built prompts | Dynamic context injection | 2025 | Agents adapt to research results |

**Deprecated/outdated:**
- `TavilySearchResults` from `@langchain/community` - use `TavilySearch` from `@langchain/tavily` instead
- Single-pass conversation generation - multi-turn back-and-forth is now standard

## Open Questions

Things that couldn't be fully resolved:

1. **Research timeout strategy**
   - What we know: Research should be async and non-blocking
   - What's unclear: Ideal timeout value (5s? 15s? 30s?)
   - Recommendation: Start with 15s timeout, proceed to active with partial results

2. **Topic merge strategy**
   - What we know: Both users can submit topics
   - What's unclear: Should topics be merged? Deduplicated? Shown to both?
   - Recommendation: Merge and deduplicate, show combined list in moderator intro

3. **Simulation preset variety**
   - What we know: "Political debate" is the primary test scenario
   - What's unclear: Should there be multiple preset configurations?
   - Recommendation: Start with one political debate preset, add more if needed

## Sources

### Primary (HIGH confidence)
- @langchain/tavily npm package - installation, TavilySearch API
- react-textarea-list GitHub - TextareaUL usage, props
- Existing codebase `src/lib/simulation/` - full simulation infrastructure
- Existing codebase `src/lib/session/` - session lifecycle, topics storage

### Secondary (MEDIUM confidence)
- LangChain docs on context engineering - pre_model_hook patterns
- DiaSynth paper - multi-persona conversation generation principles

### Tertiary (LOW confidence)
- WebSearch results on debate simulation - general approaches, not verified

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - verified from npm, existing codebase
- Architecture: HIGH - extends proven existing patterns
- Pitfalls: MEDIUM - inferred from research patterns, some from training data

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable domain)
