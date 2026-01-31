# Project Research Summary

**Project:** Moderator - AI-Moderated Conversation Platform
**Domain:** Real-time conversational AI with multi-agent orchestration
**Researched:** 2026-02-01
**Confidence:** MEDIUM-HIGH

## Executive Summary

Moderator is a real-time AI-powered conversation platform where an intelligent agent guides discussions between two participants, performs silent fact-checking via web search, and can intervene with audio responses. This is a complex real-time system combining LangGraph multi-agent orchestration, ElevenLabs text-to-speech, web search for fact verification, and WebSocket/SSE for real-time communication.

The recommended approach uses Next.js 15.5 with a custom server (not serverless), LangGraph's Supervisor Pattern with parallel sub-agents, ElevenLabs Conversational AI 2.0 for voice output, and PostgreSQL for durable state persistence. The critical path prioritizes core infrastructure (WebSockets, state management, LangGraph orchestration) before building moderation intelligence, with fact-checking and audio synthesis as parallel tracks after the foundation is stable.

Key risks center on latency (real-time conversation requires <500ms responses), multi-agent coordination failures (state loss during timeouts), and over-moderation destroying user trust. Prevention requires streaming architectures, durable checkpointing from day one, confidence thresholds with human-readable explanations, and mandatory source attribution for all fact-checks. This is not a simple CRUD app - it's a distributed real-time system with multiple external dependencies and tight latency constraints.

## Key Findings

### Recommended Stack

The stack prioritizes low-latency real-time performance with robust state management for complex multi-agent workflows. LangGraph 1.1+ provides the foundation for orchestrating parallel sub-agents (fact-checker, flow analyzer, topic researcher) with durable checkpointing and human-in-the-loop interventions. Next.js 15.5 with a custom server supports WebSocket connections required for bi-directional participant communication.

**Core technologies:**
- **Next.js 15.5 with custom server**: Full-stack framework with typed routes and Turbopack, but requires custom server for WebSocket support (not compatible with Vercel serverless)
- **LangGraph 1.1+**: Multi-agent orchestration with parallel execution via subgraphs, human-in-the-loop with interrupt(), durable execution with PostgreSQL checkpointing
- **@elevenlabs/elevenlabs-js + @elevenlabs/react**: Text-to-speech with sub-second latency using Flash models, WebRTC-based real-time audio streaming
- **@langchain/tavily**: Real-time web search purpose-built for AI fact-checking with time-range filtering and source control
- **Socket.io 4.8+**: Bi-directional real-time communication for participant messages, mute controls, and moderator broadcasts
- **Zustand 5.x**: Global state management for conversation history, participant lists, and moderator intervention tracking
- **Supabase + Prisma**: PostgreSQL for LangGraph checkpointing (durable state persistence) and session storage
- **Tailwind CSS 4.1+**: Styling with 5x faster builds and modern CSS features

**Critical decisions:**
- Use Route Handlers (not Server Actions) to avoid 15-second timeout limits
- Deploy to Railway/Render/Fly.io (not Vercel) for WebSocket support
- Use PostgreSQL checkpointing from day one (never in-memory in production)
- Use ElevenLabs Flash models and Premade/Synthetic voices for lowest latency

### Expected Features

Research reveals a clear distinction between table stakes (features users expect from any moderation platform) and differentiators (what makes Moderator unique).

**Must have (table stakes):**
- Real-time voice communication with speech-to-text transcription
- Turn-taking management and mute/unmute controls
- Session persistence and conversation memory
- Basic toxicity detection and content moderation
- User reporting mechanism
- Clear moderation guidelines and accessibility (transcripts, captions)

**Should have (competitive differentiators):**
- Silent fact-checking with deferred surfacing (core value prop - verify claims without disrupting flow)
- AI-guided dialogue based on submitted topics (keeps conversations focused and productive)
- Intelligent intervention timing (AI decides WHEN to intervene, not just IF - 89% accuracy in conflict detection)
- Voice-native AI moderator using ElevenLabs (speaks rather than displaying text banners)
- Chaos detection with automatic intervention (detect heated exchanges, interrupt before escalation - 43% conflict reduction)
- Conversation summarization with argument mapping
- Evidence citation and source linking (builds trust, differentiates from "AI said so" pattern)

**Defer (v2+):**
- Argument mapping visualization (high complexity, nice-to-have)
- Multi-language support (start English-only)
- Advanced chaos detection with auto-intervention (risk of over-moderation)
- Cultural awareness in moderation (requires significant training data)

**Anti-features (explicitly avoid):**
- Automatic content deletion without appeal
- Fully automated moderation without human fallback
- Real-time public fact-check display (humiliates participants)
- Permanent bans without graduated warnings
- Sentiment-based auto-muting (false positives on passionate but valid speech)
- Recording everything by default (privacy concerns)

### Architecture Approach

The recommended architecture uses LangGraph's Supervisor Pattern with the main Moderator as orchestrator and specialized sub-agents as workers. The system runs server-side in Next.js with real-time communication to the frontend via Server-Sent Events (SSE) or WebSockets. This enables parallel execution of fact-checking, flow analysis, and topic research while maintaining centralized decision-making.

**Major components:**
1. **NextJS API Route with WebSocket/SSE** - HTTP/WebSocket endpoint, session management, authentication; communicates with frontend and LangGraph Supervisor
2. **LangGraph Supervisor (Moderator Orchestrator)** - Decides interventions, routes to sub-agents, produces moderator audio text; has full graph state access
3. **Fact-Check Agent (Subgraph)** - Detects claims, researches via web search, reports findings; uses Tavily for real-time verification
4. **Conversation Flow Analyzer (Subgraph)** - Tracks turn-taking, detects escalation/chaos, scores conversation health passively
5. **Topic Research Agent (Subgraph)** - Gathers background info during prep phase, builds topic context for focused discussions
6. **ElevenLabs WebSocket** - Text-to-speech for moderator audio output with <500ms latency
7. **Frontend WebSocket/SSE** - Real-time message streaming, mute/unmute signals, UI state synchronization

**Critical patterns:**
- Message-based state with reducers (conversation history appends, doesn't overwrite)
- Parallel analysis with Send API (fact-checking and flow analysis run simultaneously)
- Handoff back to supervisor (sub-agents complete work and return control for decision-making)
- Streaming output with dispatchers (separate nodes for audio vs frontend)
- Checkpointing for session persistence (state survives across HTTP requests and failures)

**Build order (dependency-driven):**
Phase 1: Foundation (state schema, basic graph, API routes, checkpointer)
Phase 2: Supervisor Core (router, message handling, SSE streaming, moderator responder)
Phase 3: Flow Analysis (turn tracking, escalation detection, chaos detection)
Phase 4: Intervention System (mute state, intervention decider, frontend mute handling)
Phase 5: Fact-Checking (claim detection, web search, findings queue) - parallel to 3-4
Phase 6: Audio Output (ElevenLabs WebSocket, audio dispatcher, frontend player) - parallel to 3-4
Phase 7: Prep Phase (topic research subgraph, session phase management) - parallel to 3-4

### Critical Pitfalls

Research identified several domain-specific traps that cause rewrites or major issues if not addressed early.

1. **Cascading Multi-Agent Timeout Failures** - When one agent times out, entire workflow crashes and loses context from all agents. Prevention: Use PostgresSaver for LangGraph checkpointing from day one (never InMemorySaver in production), write partial results to durable storage, implement circuit breakers per agent, set explicit per-agent timeouts shorter than parent timeout.

2. **Over-Moderation Destroying User Trust** - AI moderation errs on side of caution, leading to 32% false positive rates that flag legitimate speech and destroy engagement. Prevention: Implement confidence thresholds with different actions (high=mute, medium=warn, low=flag), build appeal/explanation mechanism into v1, never hard-block without human-readable explanation, test extensively with edge cases (sarcasm, quotes, cultural references).

3. **Latency Breaking the Real-Time Illusion** - Sequential processing compounds latency beyond the 500ms threshold where conversations feel natural. Prevention: Use ElevenLabs Flash models (75ms inference), pre-establish WebSocket connections, parallelize sub-agents rather than sequential processing, implement streaming responses, design "pre-moderation" hints that appear before full analysis completes.

4. **Fact-Checking Hallucinations and Fabrications** - AI produces confident but fabricated fact-checks citing nonexistent sources, destroying moderator credibility entirely. Prevention: Never present fact-check results without source URLs, implement explicit "confidence + source" output format, use RAG with curated authoritative sources only, add verification step cross-referencing multiple sources, design "I'm not certain" responses, log all fact-check attempts with source data.

5. **NextJS Server Actions Timeout Mismatch** - Server Actions have 15-second default timeout on Vercel while Route Handlers allow 300 seconds. Prevention: Use Route Handlers (not Server Actions) for any AI/LLM endpoints, set explicit maxDuration in route segment config, implement streaming responses.

## Implications for Roadmap

Based on research, suggested phase structure follows dependency chains and risk mitigation priorities:

### Phase 1: Core Infrastructure & State Foundation
**Rationale:** Without durable state persistence and proper API routing, everything built on top will collapse. Multi-agent coordination failures (Pitfall #1) require PostgreSQL checkpointing from the start, not retrofitted later. The NextJS Server Actions timeout trap (Pitfall #5) dictates Route Handler architecture early.

**Delivers:**
- State schema (TypedDict with reducers for messages, claims, flow metrics)
- Basic LangGraph skeleton with START/END nodes
- Next.js API route handlers (not Server Actions) with WebSocket support
- PostgreSQL checkpointer setup (using @langchain/langgraph-checkpoint-postgres)
- Custom Next.js server for WebSocket compatibility

**Addresses:** Table stakes session persistence, foundation for all moderation logic

**Avoids:** Cascading timeout failures (Pitfall #1), NextJS timeout mismatch (Pitfall #5)

**Research Flag:** Standard patterns - well-documented LangGraph and Next.js setup, skip phase-specific research

### Phase 2: Supervisor Core & Real-Time Communication
**Rationale:** Establishes the orchestration backbone before building intelligent sub-agents. Real-time communication (WebSocket/SSE) is foundational for all moderation features. Without the supervisor router and basic message handling, parallel agents have nowhere to report back to.

**Delivers:**
- Supervisor router node with phase-based routing logic
- Basic message handling (add to state via reducers)
- SSE streaming to frontend for real-time updates
- Moderator responder node (basic LLM call with prompt engineering)
- Socket.io integration for participant messages and mute signals

**Uses:** LangGraph Supervisor Pattern, Socket.io 4.8+, Next.js streaming responses

**Implements:** NextJS API Route component, LangGraph Supervisor component from architecture

**Addresses:** Table stakes turn-taking management, real-time voice communication foundation

**Avoids:** Blocking audio in main graph (Anti-Pattern #1), single monolithic supervisor node (Anti-Pattern #2)

**Research Flag:** Standard patterns - WebSocket + LangGraph integration is well-documented

### Phase 3: Flow Analysis & Conversation Intelligence
**Rationale:** Before moderator can intervene intelligently, it needs to understand conversation dynamics. Flow analysis (turn-tracking, escalation detection, chaos scoring) provides the signals for intervention decisions. This runs in parallel with fact-checking but is simpler, so build first to validate parallel subgraph pattern.

**Delivers:**
- Turn tracking logic (who's speaking, turn imbalance scoring)
- Escalation detection (sentiment analysis, conflict indicators)
- Chaos/interruption detection (overlapping speech, rapid exchanges)
- Flow analyzer subgraph integrated with supervisor routing

**Uses:** LangGraph subgraphs with Send API for parallel execution

**Implements:** Conversation Flow Analyzer component from architecture

**Addresses:** Differentiator intelligent intervention timing (89% accuracy in conflict detection)

**Avoids:** Polling for sub-agent results (Anti-Pattern #3), latency from sequential processing (Pitfall #3)

**Research Flag:** Needs research - conflict detection and sentiment analysis for real-time conversation is niche domain, research NLP models and thresholds during phase planning

### Phase 4: Intervention System & Moderation Controls
**Rationale:** Depends on Phase 3's flow analysis signals. Intervention is the core user-facing moderation feature - mute controls, moderator responses, graduated warnings. This is where over-moderation risk (Pitfall #2) must be addressed with confidence thresholds and human-readable explanations.

**Delivers:**
- Mute state management in graph state
- Intervention decider node (passive/active/normal routing based on flow metrics)
- Active intervention flow (set mute flags, generate explanation, notify frontend)
- Frontend mute/unmute handling with visual indicators
- Appeal/explanation templates for moderation actions

**Uses:** LangGraph interrupt() for human-in-the-loop, confidence thresholds

**Implements:** Intervention decider and frontend dispatcher components from architecture

**Addresses:** Table stakes mute/unmute controls, differentiator intelligent intervention timing

**Avoids:** Over-moderation destroying trust (Pitfall #2), synchronous mute/unmute (Anti-Pattern #5)

**Research Flag:** Needs research - moderation confidence threshold calibration and explanation UX patterns need domain-specific research during planning

### Phase 5: Fact-Checking Pipeline (Parallel Track)
**Rationale:** Can proceed after Phase 2 (supervisor established) in parallel with Phases 3-4. Fact-checking is a core differentiator but doesn't block basic moderation. This is the highest hallucination risk (Pitfall #4), requiring mandatory source attribution architecture.

**Delivers:**
- Claim detection node (NLP-based claim identification from conversation)
- Web search tool integration via @langchain/tavily
- Fact-check researcher node (query formulation, result synthesis)
- Findings queue and strategic surfacing logic (deferred to natural pauses)
- Source attribution system (every claim includes URLs)

**Uses:** @langchain/tavily for web search, LangGraph subgraphs

**Implements:** Fact-Check Agent component from architecture

**Addresses:** Differentiator silent fact-checking with deferred surfacing, evidence citation

**Avoids:** Fact-checking hallucinations (Pitfall #4), storing raw search results in shared state (Anti-Pattern #4)

**Research Flag:** Needs research - claim detection and fact-verification patterns need specific research on NLP models and Tavily API capabilities

### Phase 6: Audio Output & Voice Synthesis (Parallel Track)
**Rationale:** Can proceed after Phase 2 in parallel with Phases 3-5. Audio is a key differentiator but adds complexity. Latency optimization (Pitfall #3) and barge-in handling (Pitfall #7) require streaming architecture and careful voice model selection.

**Delivers:**
- ElevenLabs WebSocket connection with persistent session
- Audio dispatcher node (fire-and-forget to avoid blocking)
- Frontend audio player integration with streaming playback
- Voice model selection (Flash models, Premade/Synthetic voices for latency)
- Barge-in detection (VAD for user interruption during playback)

**Uses:** @elevenlabs/elevenlabs-js, @elevenlabs/react, WebRTC

**Implements:** ElevenLabs WebSocket component, audio dispatcher node from architecture

**Addresses:** Differentiator voice-native AI moderator, table stakes audio output

**Avoids:** Latency breaking real-time illusion (Pitfall #3), audio interruption mishandling (Pitfall #7), ElevenLabs voice selection latency impact (Pitfall #11)

**Research Flag:** Needs research - ElevenLabs Conversational AI 2.0 API integration and latency optimization techniques need specific research during planning

### Phase 7: Prep Phase & Topic Research (Parallel Track)
**Rationale:** Can proceed after Phase 1 (state schema established) in parallel with all other phases. Prep phase is a nice-to-have feature that improves conversation quality but doesn't block core moderation. Lowest priority for MVP.

**Delivers:**
- Topic research subgraph (web search for background context)
- Session phase management (prep -> active -> ended transitions)
- Pre-session context building stored in state
- Topic submission UI and validation

**Uses:** @langchain/tavily for topic research, LangGraph subgraphs

**Implements:** Topic Research Agent component from architecture

**Addresses:** Differentiator AI-guided dialogue based on submitted topics

**Avoids:** Rate limiting during bursts (Pitfall #8)

**Research Flag:** Standard patterns - topic research is straightforward web search with summarization

### Phase Ordering Rationale

- **Critical path:** Phase 1 → Phase 2 → Phase 3 → Phase 4 delivers core moderation capability
- **Parallel tracks:** Phases 5, 6, 7 can run concurrently after Phase 2 (supervisor established)
- **Risk-driven:** Phases 1-2 address infrastructure pitfalls (state loss, timeouts, latency) before building intelligence
- **Dependency-driven:** Flow analysis (Phase 3) must precede intervention system (Phase 4) which consumes its signals
- **Complexity-staged:** Simple flow analysis (Phase 3) validates parallel subgraph pattern before complex fact-checking (Phase 5)

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (Flow Analysis):** Niche domain - conflict detection and sentiment analysis for real-time conversation needs research on NLP models, threshold calibration, edge cases
- **Phase 4 (Intervention System):** Moderation confidence threshold tuning and explanation UX patterns need domain-specific research
- **Phase 5 (Fact-Checking):** Complex integration - claim detection NLP, Tavily API capabilities, multi-source verification logic, hallucination prevention strategies
- **Phase 6 (Audio Output):** ElevenLabs Conversational AI 2.0 API integration patterns, latency optimization techniques, barge-in handling with VAD

Phases with standard patterns (skip research-phase):
- **Phase 1 (Core Infrastructure):** Well-documented LangGraph checkpointing and Next.js Route Handler patterns
- **Phase 2 (Supervisor Core):** Standard LangGraph Supervisor Pattern with WebSocket integration
- **Phase 7 (Prep Phase):** Straightforward web search with summarization, standard patterns

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All technologies verified with official docs and recent releases (Jan 2026). Version numbers confirmed via npm registry. |
| Features | MEDIUM | Table stakes validated with competitor research (Stream, ToxMod, Kialo). Differentiators based on research papers (MIT conflict detection, Factiverse fact-checking). Some metrics (89% accuracy, 43% reduction) cited from single sources needing validation. |
| Architecture | MEDIUM-HIGH | LangGraph patterns verified with official docs and community templates. Supervisor Pattern and parallel execution well-documented. Real-time communication architecture (SSE + WebSocket) validated. Some scalability numbers lack production benchmarks. |
| Pitfalls | MEDIUM | Critical pitfalls (timeout cascades, over-moderation, latency, hallucinations) validated with multiple sources. Official ElevenLabs latency docs and LangGraph persistence docs provide HIGH confidence. Some community wisdom (95% agent deployment failure rate) from single source. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

Research was comprehensive but several areas need validation during implementation:

- **Conflict detection accuracy:** 89% accuracy claim needs verification with actual conversation data and NLP model testing. Threshold calibration required during Phase 3.
- **Latency budgets:** Sub-500ms real-time target needs profiling with actual LangGraph + ElevenLabs + Tavily integration. Network variability may require adaptive thresholds.
- **Fact-checking hallucination prevention:** Multi-source verification strategy needs validation. Research suggests mandatory source attribution but specific implementation patterns require testing.
- **Over-moderation rates:** 32% false positive rate suggests aggressive confidence thresholding needed, but exact thresholds require calibration with real conversations during Phase 4.
- **Scalability at 100+ sessions:** PostgreSQL checkpointer performance at scale lacks production benchmarks. May need caching layer or state size optimization.
- **ElevenLabs barge-in handling:** VAD integration with ElevenLabs WebSocket needs implementation research during Phase 6 - documentation exists but integration pattern unclear.

## Sources

### Primary (HIGH confidence)
- [Next.js 15.5 Blog](https://nextjs.org/blog/next-15-5) - Framework features, typed routes, Turbopack
- [LangGraph Documentation](https://docs.langchain.com/oss/javascript/langgraph/overview) - Multi-agent orchestration, checkpointing, parallel execution
- [ElevenLabs Conversational AI 2.0](https://elevenlabs.io/blog/conversational-ai-2-0) - Voice synthesis features, latency optimization
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization) - Flash models, voice selection, WebSocket best practices
- [Tailwind CSS v4.0](https://tailwindcss.com/blog/tailwindcss-v4) - Performance improvements, modern CSS features
- [Socket.io Next.js Guide](https://socket.io/how-to/use-with-nextjs) - WebSocket integration patterns
- [LangChain Tavily Integration](https://docs.langchain.com/oss/javascript/integrations/tools/tavily_search) - Web search tool capabilities
- npm Registry: @langchain/langgraph v1.1.0, @elevenlabs/elevenlabs-js v2.31.0, tailwindcss v4.1.18

### Secondary (MEDIUM confidence)
- [Multi-Agent AI Gone Wrong: Coordination Failure](https://galileo.ai/blog/multi-agent-coordination-failure-mitigation) - Timeout cascade patterns
- [Why 95% of AI Agent Deployments Fail](https://parallellabs.app/why-95-of-ai-agent-deployments-are-failing-and-the-3-architecture-decisions-that-separate-success-from-47000-mistakes/) - Architecture anti-patterns
- [Content Moderation Trends 2026](https://getstream.io/blog/content-moderation-trends/) - Over-moderation risks, hybrid AI-human approach
- [AI Fact-Checking Perils and Promises](https://www.frontiersin.org/journals/artificial-intelligence/articles/10.3389/frai.2024.1341697/full) - Hallucination risks, source attribution
- [LangGraph Multi-Agent Orchestration](https://latenode.com/blog/ai-frameworks-technical-infrastructure/langgraph-multi-agent-orchestration/) - Supervisor patterns
- [MIT AI Assistant Mediators research](https://solve.mit.edu/challenges/learning-for-civic-action-challenge/solutions/72310) - Conflict detection accuracy (89%), conflict reduction (43%)
- [ElevenLabs Agents Platform Documentation](https://elevenlabs.io/docs/agents-platform/overview) - Turn-taking, WebRTC integration
- [Stream AI Moderation API](https://getstream.io/moderation/) - Toxicity detection patterns

### Tertiary (LOW confidence)
- [LangGraph State Management Medium article](https://medium.com/@omeryalcin48/langgraph-notes-state-management-62ea5b5a5cdd) - State patterns, needs validation
- [Server Action vs Route Handler timeout discussion](https://github.com/vercel/next.js/discussions/64437) - Community wisdom on timeouts
- Various Stack Overflow discussions on WebSocket deployment, latency optimization

---
*Research completed: 2026-02-01*
*Ready for roadmap: yes*
