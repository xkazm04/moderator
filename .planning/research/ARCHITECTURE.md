# Architecture Patterns

**Domain:** AI Conversation Moderation Platform
**Researched:** 2026-02-01
**Confidence:** MEDIUM-HIGH (verified against LangGraph docs and official patterns)

## Recommended Architecture

This architecture uses LangGraph's **Supervisor Pattern** with the main Moderator as the orchestrating agent and specialized sub-agents as workers. The system runs server-side in NextJS with real-time communication to the frontend via Server-Sent Events (SSE) or WebSockets.

```
                                    +------------------+
                                    |    NextJS API    |
                                    |   Route Handler  |
                                    +--------+---------+
                                             |
                              +--------------+--------------+
                              |                             |
                    +---------v---------+         +---------v---------+
                    |  WebSocket/SSE    |         |  ElevenLabs WS    |
                    |  (Frontend Comm)  |         |  (Audio Output)   |
                    +---------+---------+         +---------+---------+
                              |                             |
                              +-------------+---------------+
                                            |
                              +-------------v-------------+
                              |                           |
                              |   LangGraph Supervisor    |
                              |   (Moderator Orchestrator)|
                              |                           |
                              +--+------+------+------+---+
                                 |      |      |      |
           +---------------------+      |      |      +---------------------+
           |                            |      |                            |
+----------v----------+    +------------v------v------------+    +----------v----------+
|   Fact-Check Agent  |    |   Conversation Flow Analyzer  |    | Topic Research Agent|
|     (Sub-agent)     |    |        (Sub-agent)            |    |     (Sub-agent)     |
+----------+----------+    +-------------------------------+    +----------+----------+
           |                                                               |
           v                                                               v
   +-------+-------+                                               +-------+-------+
   | Web Search    |                                               | Web Search    |
   | Tool (Tavily) |                                               | Tool (Tavily) |
   +---------------+                                               +---------------+
```

### Component Boundaries

| Component | Responsibility | Communicates With | State Access |
|-----------|---------------|-------------------|--------------|
| **NextJS API Route** | HTTP/WebSocket endpoint, session management, authentication stub | Frontend, LangGraph Supervisor | Session config only |
| **LangGraph Supervisor (Moderator)** | Orchestrates conversation, decides interventions, routes to sub-agents, produces audio text | All sub-agents, ElevenLabs, Frontend via SSE | Full graph state |
| **Fact-Check Agent** | Detects claims, researches via web search, reports findings | Supervisor (via handoff), Web Search Tool | Own scratchpad + shared messages |
| **Conversation Flow Analyzer** | Tracks turn-taking, detects escalation/chaos, scores conversation health | Supervisor (passive reporting) | Shared messages, flow metrics |
| **Topic Research Agent** | Gathers background info during prep phase, builds topic context | Supervisor (pre-session only), Web Search Tool | Topic context channel |
| **ElevenLabs WebSocket** | Text-to-speech for moderator audio output | Receives text from Supervisor | None (output only) |
| **Frontend WebSocket/SSE** | Real-time message streaming, mute/unmute signals, UI state sync | NextJS API Route | None (receives events) |

### Data Flow

**1. Prep Phase Flow:**
```
User submits topics --> NextJS API --> Topic Research Agent --> Web Search
                                                    |
                                                    v
                                            Topic Context stored in state
                                                    |
                                                    v
                            Both users confirm --> Session begins
```

**2. Conversation Phase Flow:**
```
User A message --> NextJS API --> Add to graph state (messages channel)
                                            |
                                            v
                        Supervisor node executes (LangGraph super-step)
                                            |
                        +-------------------+-------------------+
                        |                   |                   |
                        v                   v                   v
                Fact-Check Agent    Flow Analyzer       (Route decision)
                (parallel check)    (passive score)
                        |                   |
                        v                   v
                Claim flags +       Escalation score
                research queue      chaos indicators
                        |                   |
                        +-------------------+
                                    |
                                    v
                            Supervisor decision:
                            - Normal: Continue conversation
                            - Passive: Queue fact-check for natural pause
                            - Active: Mute users, intervene, surface corrections
                                    |
                                    v
                            Moderator response text
                                    |
                        +-----------+-----------+
                        |                       |
                        v                       v
                ElevenLabs WS           SSE to Frontend
                (audio stream)          (text + mute signals)
```

**3. Intervention Flow:**
```
Escalation detected --> Supervisor sets mute flags in state
                                    |
                                    v
                        Frontend receives mute event via SSE
                        User input disabled in UI
                                    |
                                    v
                        Moderator speaks (ElevenLabs audio)
                        Surfaces accumulated fact-check findings
                                    |
                                    v
                        Order restored --> Supervisor clears mute flags
                        Frontend receives unmute event
```

## LangGraph Graph Structure

### State Schema (TypedDict with Reducers)

```typescript
// Conceptual state schema (TypeScript for documentation, actual impl in Python)
interface ModeratorState {
  // Shared message history - uses add_messages reducer
  messages: Annotated<BaseMessage[], add_messages>;

  // Session metadata
  session: {
    user_a_id: string;
    user_b_id: string;
    topics: string[];
    phase: "prep" | "active" | "ended";
  };

  // Mute state - direct overwrite
  mute_state: {
    user_a_muted: boolean;
    user_b_muted: boolean;
    intervention_reason: string | null;
  };

  // Topic research context (populated during prep)
  topic_context: Annotated<string[], operator.add>;

  // Fact-check queue - append reducer
  claim_queue: Annotated<ClaimCheck[], operator.add>;

  // Flow analysis metrics - overwrite
  flow_metrics: {
    escalation_score: number;  // 0-1
    chaos_score: number;       // 0-1
    turn_imbalance: number;    // -1 to 1 (negative = A dominating)
    last_speaker: "A" | "B" | "moderator";
  };

  // Pending moderator output
  moderator_queue: Annotated<string[], operator.add>;
}

interface ClaimCheck {
  claim_text: string;
  speaker: "A" | "B";
  timestamp: number;
  status: "pending" | "researching" | "verified" | "disputed" | "unclear";
  findings: string | null;
  sources: string[];
}
```

### Node Definitions

```
Nodes:
  - supervisor_router     : Entry point, routes based on phase/trigger
  - fact_check_detector   : Scans messages for checkable claims
  - fact_check_researcher : Executes web search for flagged claims
  - flow_analyzer         : Computes escalation/chaos metrics
  - topic_researcher      : Prep phase research
  - intervention_decider  : Decides passive/active intervention
  - moderator_responder   : Generates moderator text
  - audio_dispatcher      : Sends to ElevenLabs
  - frontend_dispatcher   : Sends SSE events
```

### Edge Definitions

```
Edges (Conceptual):
  START --> supervisor_router

  supervisor_router --[phase=prep]--> topic_researcher --> supervisor_router
  supervisor_router --[phase=active, new_message]--> parallel_analysis

  parallel_analysis --> [fact_check_detector, flow_analyzer] (parallel Send)

  fact_check_detector --[has_claims]--> fact_check_researcher
  fact_check_detector --[no_claims]--> intervention_decider
  fact_check_researcher --> intervention_decider

  flow_analyzer --> intervention_decider

  intervention_decider --[normal]--> moderator_responder --> dispatch_outputs
  intervention_decider --[passive]--> queue_findings --> moderator_responder --> dispatch_outputs
  intervention_decider --[active]--> set_mute_flags --> moderator_responder --> dispatch_outputs

  dispatch_outputs --> [audio_dispatcher, frontend_dispatcher] (parallel)

  audio_dispatcher --> END
  frontend_dispatcher --> END
```

### Subgraph Composition

**Recommended structure:** Three subgraphs composed into main supervisor graph.

```
Main Graph (Moderator Supervisor)
    |
    +-- Subgraph: FactCheckGraph
    |       Nodes: claim_detector, claim_researcher, findings_formatter
    |       Shared keys: messages (read), claim_queue (write)
    |       Private keys: research_scratchpad
    |
    +-- Subgraph: FlowAnalysisGraph
    |       Nodes: turn_tracker, escalation_detector, chaos_detector
    |       Shared keys: messages (read), flow_metrics (write)
    |       Private keys: analysis_history
    |
    +-- Subgraph: TopicResearchGraph (prep phase only)
            Nodes: topic_parser, web_researcher, context_synthesizer
            Shared keys: session.topics (read), topic_context (write)
            Private keys: raw_search_results
```

**Subgraph benefits for this project:**
- Fact-check logic can be developed/tested independently
- Flow analysis can have its own internal state without polluting main graph
- Topic research is cleanly isolated to prep phase
- Teams can work on sub-agents in parallel

## Patterns to Follow

### Pattern 1: Message-Based State with Reducers

**What:** Use `add_messages` reducer for conversation history, ensuring messages append rather than overwrite.

**When:** Any shared conversation channel.

**Example:**
```python
from typing import Annotated
from typing_extensions import TypedDict
from langgraph.graph.message import add_messages

class ModeratorState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    claim_queue: Annotated[list[dict], operator.add]  # Claims also append
    mute_state: dict  # Overwrites (no reducer)
```

### Pattern 2: Parallel Analysis with Send

**What:** Use LangGraph's `Send` API to run fact-checking and flow analysis in parallel on each new message.

**When:** Multiple independent analyses need to run simultaneously.

**Example:**
```python
def route_to_analyzers(state: ModeratorState) -> list[Send]:
    """Route new message to parallel analysis nodes."""
    return [
        Send("fact_check_detector", state),
        Send("flow_analyzer", state),
    ]

# In graph definition
graph.add_conditional_edges(
    "supervisor_router",
    route_to_analyzers,
    ["fact_check_detector", "flow_analyzer"]
)
```

### Pattern 3: Handoff Back to Supervisor

**What:** Sub-agents complete their work and return control to supervisor for decision-making.

**When:** After any sub-agent finishes processing.

**Example:**
```python
from langgraph.types import Command

def fact_check_researcher(state: ModeratorState) -> Command:
    """Research claims and hand back to supervisor."""
    # ... do research ...
    return Command(
        update={"claim_queue": updated_claims},
        goto="intervention_decider"  # Return to supervisor flow
    )
```

### Pattern 4: Streaming Output with Dispatchers

**What:** Separate nodes for dispatching to different output channels (audio, frontend).

**When:** Multiple output destinations with different protocols.

**Example:**
```python
async def audio_dispatcher(state: ModeratorState, config: RunnableConfig):
    """Stream moderator response to ElevenLabs."""
    text = state["moderator_queue"][-1]
    await elevenlabs_ws.send_text(text)
    return {}  # No state update needed

async def frontend_dispatcher(state: ModeratorState, config: RunnableConfig):
    """Send events to frontend via SSE."""
    await sse_channel.send({
        "type": "moderator_message",
        "text": state["moderator_queue"][-1],
        "mute_state": state["mute_state"]
    })
    return {}
```

### Pattern 5: Checkpointing for Session Persistence

**What:** Use LangGraph checkpointer to persist conversation state across requests.

**When:** Stateful sessions that span multiple HTTP requests.

**Example:**
```python
from langgraph.checkpoint.memory import MemorySaver

# For MVP (in-memory)
checkpointer = MemorySaver()

# For production
# from langgraph.checkpoint.postgres import PostgresSaver
# checkpointer = PostgresSaver(connection_string)

graph = builder.compile(checkpointer=checkpointer)

# Each session uses thread_id for isolation
config = {"configurable": {"thread_id": session_id}}
result = await graph.ainvoke(input, config)
```

## Anti-Patterns to Avoid

### Anti-Pattern 1: Blocking Audio in Main Graph

**What:** Waiting for ElevenLabs audio generation to complete before continuing graph execution.

**Why bad:** Audio synthesis can take 500ms+, blocking conversation flow.

**Instead:** Fire-and-forget audio dispatch. Frontend handles audio playback independently from text display.

### Anti-Pattern 2: Single Monolithic Supervisor Node

**What:** Putting all moderator logic in one giant node.

**Why bad:** Impossible to test pieces independently, no parallelization, hard to debug.

**Instead:** Decompose into specialized nodes (fact_check_detector, flow_analyzer, intervention_decider). Use subgraphs for complex sub-agents.

### Anti-Pattern 3: Polling for Sub-Agent Results

**What:** Main graph polling or waiting for sub-agent completion.

**Why bad:** Adds latency, complicates state management.

**Instead:** Use LangGraph's native parallel execution with `Send` and let the graph framework handle coordination.

### Anti-Pattern 4: Storing Raw Web Search Results in Shared State

**What:** Dumping full web search responses into the main graph state.

**Why bad:** Bloats state, exceeds token limits, slows checkpointing.

**Instead:** Sub-agents process and summarize findings into compact formats before writing to shared state. Keep raw results in subgraph-private channels.

### Anti-Pattern 5: Synchronous Mute/Unmute

**What:** Waiting for user acknowledgment of mute state before proceeding.

**Why bad:** Creates race conditions, complicates graph flow.

**Instead:** Mute state is authoritative in graph state. Frontend receives mute signal and disables input immediately. No acknowledgment needed.

## Build Order (Dependencies)

Based on component dependencies, the recommended build order:

```
Phase 1: Foundation (no dependencies)
    [1.1] State schema definition (TypedDict)
    [1.2] Basic graph skeleton with START/END
    [1.3] NextJS API route handler stub
    [1.4] In-memory checkpointer setup

Phase 2: Supervisor Core (depends on Phase 1)
    [2.1] Supervisor router node
    [2.2] Basic message handling (add to state)
    [2.3] SSE streaming to frontend
    [2.4] Moderator responder node (basic LLM call)

Phase 3: Flow Analysis (depends on Phase 2)
    [3.1] Turn tracking logic
    [3.2] Escalation detection
    [3.3] Chaos/interruption detection
    [3.4] Integration with supervisor routing

Phase 4: Intervention System (depends on Phase 3)
    [4.1] Mute state management
    [4.2] Intervention decider node
    [4.3] Active intervention flow
    [4.4] Frontend mute/unmute handling

Phase 5: Fact-Checking (depends on Phase 2, parallel to 3-4)
    [5.1] Claim detection node
    [5.2] Web search tool integration (Tavily)
    [5.3] Fact-check researcher node
    [5.4] Findings queue and surfacing

Phase 6: Audio Output (depends on Phase 2)
    [6.1] ElevenLabs WebSocket connection
    [6.2] Audio dispatcher node
    [6.3] Frontend audio player integration

Phase 7: Prep Phase (depends on Phase 1)
    [7.1] Topic research subgraph
    [7.2] Session phase management
    [7.3] Pre-session context building
```

**Critical path:** Phase 1 --> Phase 2 --> Phase 3 --> Phase 4

**Parallel tracks:**
- Phase 5 (Fact-Checking) can proceed after Phase 2
- Phase 6 (Audio) can proceed after Phase 2
- Phase 7 (Prep Phase) can proceed after Phase 1

## Real-Time Communication Architecture

### Option 1: Server-Sent Events (SSE) - RECOMMENDED for MVP

**Pros:**
- Simpler than WebSocket for unidirectional server-to-client
- Native browser support
- Works well with NextJS API routes
- Automatic reconnection built-in

**Cons:**
- Unidirectional (need separate POST for user messages)
- Connection limits in HTTP/1.1 (but HTTP/2 solves this)

**Implementation:**
```typescript
// NextJS API route
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Subscribe to LangGraph events
      for await (const event of graph.stream(input, config)) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### Option 2: WebSocket - For Full Bidirectional

**Pros:**
- True bidirectional communication
- Lower latency for frequent messages
- Better for audio streaming integration

**Cons:**
- More complex server setup
- Requires separate WebSocket server or NextJS custom server
- Connection management overhead

**When to use:** If audio input from users is added later, or if message frequency is very high.

### ElevenLabs Integration Pattern

```typescript
// Dedicated WebSocket connection to ElevenLabs
class ElevenLabsAudioDispatcher {
  private ws: WebSocket;

  constructor(agentId: string) {
    this.ws = new WebSocket(
      `wss://api.elevenlabs.io/v1/convai/conversation?agent_id=${agentId}`
    );
  }

  async speak(text: string): Promise<void> {
    // Send text, receive audio chunks
    this.ws.send(JSON.stringify({ text }));
    // Audio chunks streamed back to frontend
  }
}
```

## Scalability Considerations

| Concern | Single Session | 10 Sessions | 100+ Sessions |
|---------|---------------|-------------|---------------|
| **State Storage** | In-memory checkpointer | In-memory OK | PostgreSQL checkpointer |
| **Web Search Rate Limits** | No concern | Monitor Tavily usage | Caching layer, rate limiting per session |
| **ElevenLabs Connections** | 1 WS connection | Connection pool | Connection pool with queue |
| **LLM Calls** | Direct calls | Direct calls | Consider batching, caching common responses |
| **Frontend Connections** | 1 SSE | Multiple SSE OK | Consider WebSocket gateway |

## Sources

**HIGH Confidence (Official Documentation):**
- [LangGraph Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api)
- [LangGraph Subgraphs](https://docs.langchain.com/oss/python/langgraph/use-subgraphs)
- [LangGraph Supervisor Pattern](https://github.com/langchain-ai/langgraph-supervisor-py)
- [ElevenLabs WebSocket API](https://elevenlabs.io/docs/agents-platform/libraries/web-sockets)

**MEDIUM Confidence (Verified Patterns):**
- [LangGraph Multi-Agent Network](https://langchain-ai.github.io/langgraph/tutorials/multi_agent/multi-agent-collaboration/)
- [Building Production-Ready AI Agents with Next.js and LangGraph.js](https://dev.to/ialijr/building-production-ready-ai-agents-with-nextjs-and-langgraphjs-1a79)
- [Fullstack LangGraph NextJS Agent Template](https://github.com/agentailor/fullstack-langgraph-nextjs-agent)

**MEDIUM Confidence (Community Patterns):**
- [LangGraph State Management](https://medium.com/@omeryalcin48/langgraph-notes-state-management-62ea5b5a5cdd)
- [Exa Multi-Agent Web Research System](https://www.blog.langchain.com/exa/)
- [Voice Agent Interruption Handling](https://docs.yellow.ai/docs/cookbooks/voice-as-channel/usecases/interrupthandling)

**LOW Confidence (Needs Validation):**
- Specific latency numbers for ElevenLabs integration (depends on network, voice model)
- PostgreSQL checkpointer performance at scale (no production benchmarks found)
