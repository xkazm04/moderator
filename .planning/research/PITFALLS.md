# Domain Pitfalls

**Domain:** AI-Moderated Conversation Platform (Real-time moderation with LangGraph, fact-checking, audio synthesis)
**Researched:** 2026-02-01
**Overall Confidence:** MEDIUM (Multiple sources cross-referenced, some areas have limited production evidence)

---

## Critical Pitfalls

Mistakes that cause rewrites or major issues. Address these in early phases or face significant rework.

---

### Pitfall 1: Cascading Multi-Agent Timeout Failures

**What goes wrong:** When Agent C encounters an API timeout after completing 80% of a task, workflows crash entirely. You lose the context Agent A gathered, the analysis Agent B completed, and the partial work Agent C generated. At production scale with 50 concurrent requests, completion time degrades to 8 minutes and timeout rates spike to 15%.

**Why it happens:** Multi-agent systems lack robust mechanisms for maintaining shared context during failures. LangGraph's in-memory checkpointer loses state on process restart. Agent coordination delays of 200-500ms between calls compound into mysterious timeout errors.

**Consequences:**
- Complete conversation state loss during moderation
- Users see moderator "glitch" mid-intervention
- Fact-check results disappear, requiring re-execution
- Parallel sub-agents complete work that never gets used

**Prevention:**
1. Use PostgresSaver or DynamoDBSaver for LangGraph checkpointing from day one (never InMemorySaver in production)
2. Design each agent node to write partial results to durable storage before completing
3. Implement circuit breakers that isolate misbehaving agents before contaminating the system
4. Set explicit per-agent timeouts shorter than the parent orchestrator timeout
5. Define "graceful pause and resume" semantics for every agent

**Detection (Warning Signs):**
- Development works fine, production has intermittent "conversation reset" bugs
- Logs show successful sub-agent completions with no final output
- Test runs with artificial delays cause full workflow failures
- Memory usage spikes during concurrent sessions

**Phase Mapping:** Core Infrastructure phase - must be solved before any agent coordination

**Sources:**
- [Multi-Agent AI Gone Wrong: How Coordination Failure Creates Hallucinations](https://galileo.ai/blog/multi-agent-coordination-failure-mitigation)
- [Why 95% of AI Agent Deployments Are Failing](https://parallellabs.app/why-95-of-ai-agent-deployments-are-failing-and-the-3-architecture-decisions-that-separate-success-from-47000-mistakes/)
- [LangGraph Persistence Docs](https://docs.langchain.com/oss/python/langgraph/persistence)

---

### Pitfall 2: Over-Moderation Destroying User Trust

**What goes wrong:** AI moderation systems err on the side of caution, leading to false positives where legitimate speech is flagged. Keyword-based detection censors marginalized communities using reclaimed terms while missing genuinely problematic content with subtle phrasing. Detection tools show false positive rates up to 32%.

**Why it happens:** Moderation models lack contextual understanding. They can't distinguish sarcasm, cultural references, or reclaimed language from genuine violations. Training data reflects biases. The "safe" default is to over-moderate, but this destroys trust and engagement.

**Consequences:**
- Users feel censored and misunderstood
- Community backlash and exodus to competing platforms
- Creators/participants stop engaging for fear of "AI glitch" muting
- Platform reputation damage from viral "wrongly muted" incidents

**Prevention:**
1. Implement confidence thresholds with different actions (high confidence = mute, medium = warn, low = flag for review)
2. Build appeal/explanation mechanism into v1 - users must understand WHY they were moderated
3. Never hard-block without human-readable explanation
4. Test extensively with edge cases: sarcasm, quotes, reclaimed terms, cultural references
5. Design "soft intervention" modes (interject, redirect) before resorting to mute
6. Log all moderation decisions with reasoning for post-hoc analysis

**Detection (Warning Signs):**
- User complaints about "unfair" mutes cluster around specific topics
- Moderation rates significantly higher than expected for benign test conversations
- Users self-censor or phrase awkwardly to avoid triggers
- Community discussions include "how to avoid the moderator" threads

**Phase Mapping:** Moderation Logic phase - requires careful threshold tuning and UX for explanations

**Sources:**
- [The one problem with AI content moderation? It doesn't work](https://www.computerweekly.com/feature/The-one-problem-with-AI-content-moderation-It-doesnt-work)
- [2026: AI Moderation and Regulations Fuel Rapid Vanishing of Online Videos](https://www.webpronews.com/2026-ai-moderation-and-regulations-fuel-rapid-vanishing-of-online-videos/)
- [Content Moderation Trends 2026](https://getstream.io/blog/content-moderation-trends/)

---

### Pitfall 3: Latency Breaking the Real-Time Illusion

**What goes wrong:** Human conversation requires 300-500ms response windows. Delays beyond 500ms feel unnatural. Beyond 1.2 seconds, users interrupt or disengage. Sequential processing (transcribe -> analyze -> fact-check -> synthesize) compounds latency, making "real-time" moderation feel sluggish and artificial.

**Why it happens:** LLM inference is the primary latency contributor. Chaining multiple LLM calls (orchestrator + sub-agents) multiplies latency. ElevenLabs WebSocket initialization alone takes ~800ms on first connection. Web search for fact-checking adds network round-trip time.

**Consequences:**
- Moderator interventions arrive too late to be effective
- Audio feels out-of-sync with conversation flow
- Users talk over the moderator, creating confusion
- Fact-checks delivered after the conversation has moved on become irrelevant

**Prevention:**
1. Use ElevenLabs Flash models (75ms inference) over Multilingual v2 for real-time
2. Pre-establish WebSocket connections - reuse SSL/TLS sessions to skip handshake
3. Use global API endpoint (api-global-preview.elevenlabs.io) for geographic routing
4. Parallelize sub-agents (fact-check, tone analysis, context retrieval) rather than sequential
5. Design streaming responses - start audio playback while still generating
6. Implement "pre-moderation" hints that appear before full analysis completes
7. Profile every component individually; the slowest link dominates

**Detection (Warning Signs):**
- Users report moderator "responds after the moment has passed"
- Conversation transcripts show overlapping speech with moderator
- Average intervention latency exceeds 800ms
- WebSocket reconnections correlate with latency spikes

**Phase Mapping:** Audio Integration phase - requires streaming architecture from the start

**Sources:**
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization)
- [Text-to-Speech Latency: How to Minimize TTS Latency](https://picovoice.ai/blog/text-to-speech-latency/)
- [Voice AI Infrastructure Guide](https://introl.com/blog/voice-ai-infrastructure-real-time-speech-agents-asr-tts-guide-2025)

---

### Pitfall 4: Fact-Checking Hallucinations and Fabrications

**What goes wrong:** AI systems produce "confident but fabricated outputs" - hallucinated fact-checks citing nonexistent sources, inventing statistics, or misrepresenting search results. The moderator corrects users with incorrect information, destroying credibility entirely.

**Why it happens:** LLMs pattern-match on training data rather than truly understanding truth. Web search results may be outdated, biased, or misinterpreted. Fact-checking models lack explainability - they can't show their work. Tools optimized for English perform poorly on other languages.

**Consequences:**
- Moderator states incorrect "facts" with high confidence
- Users catch mistakes, moderator credibility collapses
- Legal/compliance risks from false statements
- Worse than no moderation - active misinformation

**Prevention:**
1. Never present fact-check results without source URLs
2. Implement explicit "confidence + source" output format for every claim
3. Use RAG with authoritative sources only - curate the search space
4. Add verification step: cross-reference claims against multiple sources before stating
5. Design "I'm not certain" responses - never pretend confidence
6. Log all fact-check attempts with source data for post-hoc auditing
7. Test with deliberately false claims to verify detection rates

**Detection (Warning Signs):**
- Fact-check outputs lack source citations
- Users report "the moderator was wrong about X"
- Fact-checks on the same topic give inconsistent results
- Search result parsing shows misattributed quotes

**Phase Mapping:** Fact-Checking phase - requires source attribution architecture from design

**Sources:**
- [The perils and promises of fact-checking with LLMs](https://www.frontiersin.org/journals/artificial-intelligence/articles/10.3389/frai.2024.1341697/full)
- [Five lessons from our fact checking in 2025](https://fullfact.org/politics/five-lessons-from-our-fact-checking-2025/)
- [Part of the problem and part of the solution: AI in fact-checking](https://edmo.eu/blog/part-of-the-problem-and-part-of-the-solution-the-paradox-of-ai-in-fact-checking/)

---

## Moderate Pitfalls

Mistakes that cause delays or technical debt. Address in appropriate phases.

---

### Pitfall 5: NextJS Server Actions Timeout Mismatch

**What goes wrong:** Server Actions have 15-second default timeout on Vercel while Route Handlers allow 300 seconds. Developers build with Server Actions (cleaner API), deploy to production, and hit FUNCTION_INVOCATION_TIMEOUT on any LLM call taking more than 10-15 seconds.

**Why it happens:** The convenient Server Actions pattern encourages their use, but the timeout constraints aren't obvious until production. LLM calls with complex orchestration easily exceed 15 seconds. Vercel Hobby tier limits to 10 seconds regardless.

**Consequences:**
- Production deployments fail mysteriously after local success
- Emergency migration from Server Actions to Route Handlers
- Architecture decisions made for the wrong reasons

**Prevention:**
1. Use Route Handlers (not Server Actions) for any AI/LLM endpoints
2. Set explicit maxDuration in route segment config
3. Implement streaming responses to avoid timeout entirely
4. Consider edge functions for longer-running operations
5. Test with production-like latency early (add artificial delays)

**Detection (Warning Signs):**
- "Works locally, fails on Vercel" pattern
- FUNCTION_INVOCATION_TIMEOUT in production logs
- Server Actions timing out at exactly 10 or 15 seconds

**Phase Mapping:** Core Infrastructure phase - architecture decision

**Sources:**
- [Server Action 15s vs Route Handler 300s timeout](https://github.com/vercel/next.js/discussions/64437)
- [How to solve Next.js timeouts](https://www.inngest.com/blog/how-to-solve-nextjs-timeouts)
- [maxDuration and server actions](https://github.com/vercel/next.js/discussions/58855)

---

### Pitfall 6: LangGraph Development Environment State Loss

**What goes wrong:** `langgraph dev` ignores checkpointer configuration and forces in-memory storage. Every hot reload during development wipes conversation state, making iterative development of multi-turn moderation flows extremely painful.

**Why it happens:** Known bug in langgraph dev tooling as of early 2026. The compile(checkpointer=checkpointer) configuration is bypassed. Even the .langgraph_api directory isn't used for persistence.

**Consequences:**
- Developers must recreate conversation state from scratch after every code change
- Complex multi-turn moderation scenarios impossible to test efficiently
- False confidence that checkpointing works (it does in production, not dev)

**Prevention:**
1. Don't rely on langgraph dev for stateful testing
2. Write integration tests that explicitly test checkpoint persistence
3. Use a local Postgres container for development with PostgresSaver
4. Create test fixtures that restore known states

**Detection (Warning Signs):**
- "My checkpointer config isn't working" during development
- State persists in production but not locally
- Hot reload causes conversation reset

**Phase Mapping:** Core Infrastructure phase - development environment setup

**Sources:**
- [langgraph dev Ignores Checkpointer Configuration](https://github.com/langchain-ai/langgraph/issues/5790)
- [Mastering LangGraph Checkpointing 2025](https://sparkco.ai/blog/mastering-langgraph-checkpointing-best-practices-for-2025)

---

### Pitfall 7: Audio Interruption (Barge-In) Mishandling

**What goes wrong:** When a user speaks while the moderator's audio is playing, the system either: (a) ignores the user, (b) plays over them creating cacophony, or (c) abruptly cuts off mid-word. None of these feel natural.

**Why it happens:** Barge-in requires coordinating microphone monitoring during TTS playback, instant TTS cancellation, audio buffer management, and immediate speech recognition on the interruption. This is complex real-time coordination that's easy to get wrong.

**Consequences:**
- Conversations feel robotic and frustrating
- Users learn they can't interrupt the moderator naturally
- Audio glitches and cut-off words
- State confusion when interrupted moderation was mid-explanation

**Prevention:**
1. Design for interruption from day one - not a "nice to have"
2. Track exactly how much audio was played before interruption
3. Implement "graceful interrupt" that completes current thought before stopping
4. Use VAD (Voice Activity Detection) to detect user speech during playback
5. Test with aggressive interrupters as a use case

**Detection (Warning Signs):**
- Users report "I couldn't get a word in"
- Audio glitches at interruption points
- Moderator repeats itself after interruption
- State inconsistency after user interrupts

**Phase Mapping:** Audio Integration phase - requires streaming and cancellation architecture

**Sources:**
- [OpenAI Realtime API - Interruptions](https://platform.openai.com/docs/guides/realtime-conversations)
- [Streaming Text-to-Speech for AI Agents](https://picovoice.ai/blog/streaming-text-to-speech-for-ai-agents/)

---

### Pitfall 8: Rate Limiting Causing Cascading Failures

**What goes wrong:** A burst of users triggers rate limits on web search APIs, LLM providers, or TTS services. Instead of graceful degradation, the application enters a failure spiral - threads hang, retries pile up, and the entire system becomes unresponsive.

**Why it happens:** Without proper rate limit handling, 429 responses cause cascading problems. Requests pile up, threads hang, or the application continuously retries without backing off. External API rate limits change unexpectedly (e.g., Google/Gemini API limits changed December 2025).

**Consequences:**
- Service outage during peak usage
- All users affected by one user's burst
- Emergency debugging during traffic spike
- Potential cost overruns from retry storms

**Prevention:**
1. Implement exponential backoff with jitter for all external API calls
2. Use queues (Redis, Kafka) to smooth bursts
3. Design graceful degradation: disable fact-checking before disabling core moderation
4. Set circuit breakers per external service
5. Cache common queries to reduce API calls
6. Monitor rate limit headers proactively, not reactively

**Detection (Warning Signs):**
- 429 responses in logs during normal traffic
- Latency spikes correlate with rate limit resets
- Thread pool exhaustion warnings
- Cost anomalies in API billing

**Phase Mapping:** Core Infrastructure phase - implement for all external APIs

**Sources:**
- [API Rate Limiting 2026 Guide](https://www.levo.ai/resources/blogs/api-rate-limiting-guide-2026)
- [API Rate Limit Exceeded: Causes, Fixes, Best Practices](https://www.digitalapi.ai/blogs/api-rate-limit-exceeded)

---

## Minor Pitfalls

Mistakes that cause annoyance but are fixable.

---

### Pitfall 9: Moderation Explanation Opacity

**What goes wrong:** Users are muted or warned but don't understand why. They feel unfairly treated, file appeals that moderators can't adjudicate because there's no decision log, and trust erodes.

**Why it happens:** Teams focus on moderation accuracy without equal focus on explainability. Moderation models output confidence scores but not human-readable reasoning. "Move fast" pressure delays building appeal flows.

**Prevention:**
1. Every moderation action must have a user-facing explanation template
2. Log full moderation context (what was said, what rule triggered, confidence)
3. Design appeal flow before building moderation logic
4. Test explanations with real users for clarity

**Detection (Warning Signs):**
- High appeal rates
- Appeals contain "I don't understand why"
- Support team can't explain decisions

**Phase Mapping:** Moderation Logic phase - design alongside detection

---

### Pitfall 10: Language and Cultural Bias

**What goes wrong:** Moderation systems trained on English/Western data over-enforce in some regions and under-enforce in others. Non-English content gets wrong moderation decisions. Cultural context (sarcasm, idioms) is misread.

**Why it happens:** LLM capabilities remain limited outside English and major European languages. Training data reflects creator biases. Global platforms apply local norms inappropriately.

**Prevention:**
1. Scope v1 to specific language/cultural context, don't pretend to be universal
2. Test with native speakers of target languages
3. Build cultural context into prompts explicitly
4. Consider language-specific moderation thresholds

**Detection (Warning Signs):**
- Non-English users report higher false positive rates
- Moderation accuracy varies by user demographics
- Idioms and cultural references trigger false positives

**Phase Mapping:** Post-MVP - explicitly scope v1 to English or specific language

**Sources:**
- [Generative AI is proving less useful in small languages](https://reutersinstitute.politics.ox.ac.uk/news/generative-ai-already-helping-fact-checkers-its-proving-less-useful-small-languages-and)

---

### Pitfall 11: ElevenLabs Voice Selection Impact on Latency

**What goes wrong:** Developers choose voices based on quality without considering latency. Instant Voice Clones generate speech slower than Premade or Synthetic voices. Using Multilingual v2 with the global API endpoint actually increases latency.

**Why it happens:** Voice quality is the obvious evaluation criterion. Latency differences aren't documented prominently. Model-endpoint compatibility isn't tested until production.

**Prevention:**
1. Use Premade or Synthetic voices for low-latency applications
2. Only use api-global-preview endpoint with Turbo and Flash models
3. Benchmark latency with actual production voices, not default test voices
4. Document voice choice rationale including latency tradeoffs

**Detection (Warning Signs):**
- Latency increases after voice customization
- Global endpoint slower than expected for Multilingual models

**Phase Mapping:** Audio Integration phase - voice selection decision

**Sources:**
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization)

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation | Severity |
|-------------|---------------|------------|----------|
| Core Infrastructure | Timeout cascades, checkpointing | Use PostgresSaver, Route Handlers, circuit breakers | CRITICAL |
| Multi-Agent Orchestration | Coordination failures, state loss | Durable checkpoints, explicit timeouts, partial result saves | CRITICAL |
| Moderation Logic | Over-moderation, opacity | Confidence thresholds, explanation templates, appeal flow | CRITICAL |
| Fact-Checking | Hallucinations, no sources | Mandatory source attribution, multi-source verification | CRITICAL |
| Audio Integration | Latency, barge-in failures | Streaming, WebSocket reuse, Flash models, VAD | HIGH |
| Rate Limiting | Cascade failures | Exponential backoff, circuit breakers, graceful degradation | MEDIUM |
| Text-First V1 | Skipped audio prep | Design state model for audio from start | MEDIUM |
| Production Deployment | NextJS timeout mismatch | Route Handlers, maxDuration config | MEDIUM |

---

## Summary: What Makes This Domain Particularly Tricky

1. **Real-Time Compounds Everything:** Latency budgets are tight (500ms), so every architectural decision matters. Sequential processing is the enemy.

2. **Multi-Agent = Multi-Failure-Modes:** Parallel sub-agents multiply both capability and failure surface. One agent's timeout can orphan others' work.

3. **Moderation Trust is Fragile:** One viral "wrongly muted" incident can destroy platform reputation. Over-moderation alienates users faster than under-moderation.

4. **Fact-Checking is Ironic Hallucination Risk:** The very system meant to correct misinformation can generate it. Source attribution isn't optional.

5. **Audio Adds Real-Time Pressure:** Text can be edited before display. Audio streams in real-time with no take-backs. Interruption handling is complex.

6. **External API Dependency Chain:** LLM + TTS + Search = three external services that can rate-limit, timeout, or fail independently.

---

## Sources Summary

**Confidence: HIGH (Official Documentation)**
- [ElevenLabs Latency Optimization](https://elevenlabs.io/docs/developers/best-practices/latency-optimization)
- [LangGraph Persistence Docs](https://docs.langchain.com/oss/python/langgraph/persistence)
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime-conversations)
- [Next.js Route Segment Config](https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config)

**Confidence: MEDIUM (Multiple Credible Sources)**
- [Multi-Agent AI Gone Wrong - Galileo](https://galileo.ai/blog/multi-agent-coordination-failure-mitigation)
- [Why 95% of AI Agent Deployments Fail](https://parallellabs.app/why-95-of-ai-agent-deployments-are-failing-and-the-3-architecture-decisions-that-separate-success-from-47000-mistakes/)
- [LangGraph Checkpointing Bug Report](https://github.com/langchain-ai/langgraph/issues/5790)
- [Content Moderation Trends 2026](https://getstream.io/blog/content-moderation-trends/)
- [AI Fact-Checking Perils and Promises](https://www.frontiersin.org/journals/artificial-intelligence/articles/10.3389/frai.2024.1341697/full)

**Confidence: LOW (Single Source, Community Wisdom)**
- Various Medium articles on agent patterns
- Stack Overflow discussions on NextJS timeouts
