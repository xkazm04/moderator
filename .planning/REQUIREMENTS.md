# Requirements: Moderator

**Defined:** 2025-01-31
**Core Value:** Keep conversations honest, factual, and focused on solutions rather than empty words — with an AI moderator that has real-time research capabilities and can enforce civility.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Infrastructure

- [ ] **INFRA-01**: Next.js app with Tailwind CSS styling
- [ ] **INFRA-02**: SSE streaming for LangGraph agent responses to frontend
- [ ] **INFRA-03**: LangGraph orchestrator with supervisor pattern for multi-agent coordination
- [ ] **INFRA-04**: Real-time message synchronization between participants

### Conversation Flow

- [ ] **FLOW-01**: User can access page and take one of two available slots (left/right)
- [ ] **FLOW-02**: User can enter bullet-point topics before confirming presence
- [ ] **FLOW-03**: Research agents gather web information on submitted topics during prep phase
- [ ] **FLOW-04**: Both users confirm presence via button click to start session
- [ ] **FLOW-05**: AI moderator introduces itself when session starts
- [ ] **FLOW-06**: Text-based messaging between participants (simulates audio)
- [ ] **FLOW-07**: AI moderator actively guides conversation based on submitted topics
- [ ] **FLOW-08**: Conversation memory maintained throughout session

### Moderation & Intervention

- [ ] **MOD-01**: Moderator can mute users (disable text input) when intervention needed
- [ ] **MOD-02**: Moderator can unmute users to restore conversation flow
- [ ] **MOD-03**: Chaos/escalation detection identifies heated exchanges
- [ ] **MOD-04**: Intelligent intervention timing (AI decides WHEN to intervene)
- [ ] **MOD-05**: Confidence thresholds with graduated response (passive observation → verbal warning → active intervention → mute)

### Fact-Checking

- [ ] **FACT-01**: Silent claim detection flags statements for fact-checking
- [ ] **FACT-02**: Deferred surfacing presents fact-checks at natural conversation pauses
- [ ] **FACT-03**: Every fact-check includes source attribution (URLs) to prevent hallucinations

### Audio Output

- [ ] **AUDIO-01**: ElevenLabs integration for moderator text-to-speech
- [ ] **AUDIO-02**: Streaming audio playback as moderator speaks
- [ ] **AUDIO-03**: Low-latency optimization using Flash models (<500ms target)

### UI & Experience

- [ ] **UI-01**: Three-panel layout (User A left | Moderator silhouette center | User B right)
- [ ] **UI-02**: Clear visual indicators for mute state
- [ ] **UI-03**: Moderator represented by silhouette (distinct non-human presence)
- [ ] **UI-04**: "Simulate political debate" test button for development
- [ ] **UI-05**: Dynamic, clean, responsive interface

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Advanced Infrastructure

- **INFRA-05**: PostgreSQL checkpointing for durable state persistence
- **INFRA-06**: WebSocket for bi-directional real-time communication (upgrade from SSE/polling)

### Advanced Fact-Checking

- **FACT-04**: Web search verification via Tavily API for fact-checks
- **FACT-05**: Multi-source verification cross-referencing claims

### Advanced Moderation

- **MOD-06**: Appeal mechanism for moderation decisions
- **MOD-07**: Human-readable explanations for every moderation action

### Advanced Audio

- **AUDIO-04**: Barge-in detection (interrupt playback when user speaks)
- **AUDIO-05**: Voice activity detection (VAD) integration

### Extended Features

- **EXT-01**: Conversation summarization at session end
- **EXT-02**: Argument mapping visualization
- **EXT-03**: Multi-language support

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Actual video/audio capture from users | Text simulates speech for v1; audio capture is v2+ |
| User authentication/accounts | Anonymous slot-based joining sufficient for MVP |
| Persistent history across sessions | In-memory only; durable persistence is v2 |
| Mobile-optimized UI | Desktop-first for v1 |
| Multiple concurrent rooms | Single room for v1 |
| Automatic content deletion | Anti-feature: destroys trust without appeal |
| Sentiment-based auto-muting | Anti-feature: high false positives on passionate speech |
| Real-time public fact-check display | Anti-feature: humiliates participants |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| INFRA-01 | Phase 1 | Pending |
| INFRA-02 | Phase 1 | Pending |
| INFRA-03 | Phase 1 | Pending |
| INFRA-04 | Phase 2 | Pending |
| FLOW-01 | Phase 2 | Pending |
| FLOW-02 | Phase 7 | Pending |
| FLOW-03 | Phase 7 | Pending |
| FLOW-04 | Phase 2 | Pending |
| FLOW-05 | Phase 3 | Pending |
| FLOW-06 | Phase 2 | Pending |
| FLOW-07 | Phase 3 | Pending |
| FLOW-08 | Phase 2 | Pending |
| MOD-01 | Phase 4 | Pending |
| MOD-02 | Phase 4 | Pending |
| MOD-03 | Phase 3 | Pending |
| MOD-04 | Phase 4 | Pending |
| MOD-05 | Phase 4 | Pending |
| FACT-01 | Phase 5 | Pending |
| FACT-02 | Phase 5 | Pending |
| FACT-03 | Phase 5 | Pending |
| AUDIO-01 | Phase 6 | Pending |
| AUDIO-02 | Phase 6 | Pending |
| AUDIO-03 | Phase 6 | Pending |
| UI-01 | Phase 1 | Pending |
| UI-02 | Phase 4 | Pending |
| UI-03 | Phase 1 | Pending |
| UI-04 | Phase 7 | Pending |
| UI-05 | Phase 1 | Pending |

**Coverage:**
- v1 requirements: 27 total
- Mapped to phases: 27
- Unmapped: 0

---
*Requirements defined: 2025-01-31*
*Last updated: 2026-02-01 after roadmap creation*
