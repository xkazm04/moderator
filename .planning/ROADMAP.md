# Roadmap: Moderator

## Overview

This roadmap delivers an AI-moderated conversation platform in 7 phases. The critical path establishes infrastructure (Phase 1), real-time communication (Phase 2), conversation intelligence (Phase 3), and intervention controls (Phase 4). Phases 5-7 run as parallel tracks adding fact-checking, audio output, and topic research capabilities after the supervisor core is stable. Each phase delivers a complete, verifiable capability.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Core Infrastructure** - Next.js app with LangGraph orchestrator and three-panel UI shell
- [x] **Phase 2: Supervisor & Real-Time** - Real-time message synchronization with supervisor routing
- [x] **Phase 3: Conversation Flow** - Moderator introduces and guides conversation with escalation detection
- [x] **Phase 4: Intervention System** - Mute/unmute controls with graduated response based on confidence
- [ ] **Phase 5: Fact-Checking** - Silent claim detection with source-attributed verification
- [ ] **Phase 6: Audio Output** - ElevenLabs voice synthesis for moderator responses
- [ ] **Phase 7: Prep Phase & Testing** - Topic submission and research during session setup

## Phase Details

### Phase 1: Core Infrastructure
**Goal**: Functional Next.js application with LangGraph supervisor skeleton and three-panel UI layout
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, UI-01, UI-03, UI-05
**Success Criteria** (what must be TRUE):
  1. User can load the application and see three distinct panels (left, center, right)
  2. Center panel displays a moderator silhouette that is clearly non-human
  3. SSE endpoint streams messages from LangGraph to the frontend
  4. LangGraph orchestrator initializes with supervisor pattern and basic state schema
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Project setup with Next.js + Tailwind + LangGraph supervisor skeleton
- [x] 01-02-PLAN.md — Three-panel UI layout with moderator silhouette
- [x] 01-03-PLAN.md — SSE streaming endpoint connecting LangGraph to frontend

### Phase 2: Supervisor & Real-Time
**Goal**: Two users can join slots, exchange text messages in real-time, with moderator aware of conversation
**Depends on**: Phase 1
**Requirements**: INFRA-04, FLOW-01, FLOW-04, FLOW-06, FLOW-08
**Success Criteria** (what must be TRUE):
  1. User can take one of two available slots (left or right panel)
  2. Both users can confirm presence via button click to start session
  3. Text messages sent by one user appear in real-time for the other user
  4. Conversation history persists throughout the session (messages don't disappear on refresh)
  5. Supervisor receives all messages and maintains conversation state
**Plans**: 3 plans

Plans:
- [x] 02-01-PLAN.md — Session store, API endpoint, and useSession hook for slot management
- [x] 02-02-PLAN.md — Extended streaming API with session validation and message history
- [x] 02-03-PLAN.md — Complete chat UI with slot claiming, presence confirmation, and real-time messaging

### Phase 3: Conversation Flow
**Goal**: AI moderator actively participates in conversation, introducing itself and guiding discussion
**Depends on**: Phase 2
**Requirements**: FLOW-05, FLOW-07, MOD-03
**Success Criteria** (what must be TRUE):
  1. When session starts, moderator introduces itself with a spoken/displayed message
  2. Moderator generates contextual guidance based on conversation content
  3. System detects heated exchanges (rapid messages, escalating language)
  4. Flow analysis metrics are available to supervisor for routing decisions
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — Moderator agent module with introduction generation and conversation metrics
- [x] 03-02-PLAN.md — Stream integration with escalation detection and UI updates
- [x] 03-03-PLAN.md — Wire moderator introduction and messages to ModeratorPanel (gap closure)

### Phase 4: Intervention System
**Goal**: Moderator can mute/unmute participants with graduated response levels based on conversation state
**Depends on**: Phase 3
**Requirements**: MOD-01, MOD-02, MOD-04, MOD-05, UI-02
**Success Criteria** (what must be TRUE):
  1. When moderator mutes a user, their text input is disabled and they cannot send messages
  2. When moderator unmutes a user, their text input is restored
  3. UI shows clear visual indicator when a user is muted
  4. Moderator chooses intervention level based on confidence (passive observation, verbal warning, active intervention, mute)
  5. Intervention timing is intelligent (moderator decides WHEN to intervene, not just IF)
**Plans**: 4 plans

Plans:
- [x] 04-01-PLAN.md — Mute state management in session store (types + methods)
- [x] 04-02-PLAN.md — Graduated intervention logic with warning tracking
- [x] 04-03-PLAN.md — Wire mute state to stream API, client hooks, and UI
- [x] 04-04-PLAN.md — Auto-unmute after cooling period (gap closure for MOD-02)

### Phase 5: Fact-Checking
**Goal**: Claims in conversation are silently flagged, verified via web search, and surfaced with source attribution
**Depends on**: Phase 2
**Requirements**: FACT-01, FACT-02, FACT-03
**Success Criteria** (what must be TRUE):
  1. Statements containing factual claims are automatically detected in conversation
  2. Fact-checks appear at natural conversation pauses, not immediately after claims
  3. Every fact-check includes source URLs (never presented without attribution)
  4. Fact-checking runs in background without blocking conversation flow
**Plans**: 3 plans

Plans:
- [ ] 05-01-PLAN.md — Fact-checking types and LLM-based claim extraction agent
- [ ] 05-02-PLAN.md — Tavily web search verification and pending fact-check queue
- [ ] 05-03-PLAN.md — Wire fact-checking to stream API, hooks, and ModeratorPanel UI

### Phase 6: Audio Output
**Goal**: Moderator speaks responses via ElevenLabs text-to-speech with low latency
**Depends on**: Phase 2
**Requirements**: AUDIO-01, AUDIO-02, AUDIO-03
**Success Criteria** (what must be TRUE):
  1. Moderator responses are converted to audio and played in browser
  2. Audio streams as moderator speaks (not delayed until full response complete)
  3. Audio latency is under 500ms from text generation to playback start
  4. Audio playback works reliably across browser sessions
**Plans**: 2 plans

Plans:
- [ ] 06-01-PLAN.md — Server-side ElevenLabs TTS streaming endpoint
- [ ] 06-02-PLAN.md — Client-side audio playback hook and moderator wiring

### Phase 7: Prep Phase & Testing
**Goal**: Users can submit topics before session, research runs during prep, and test button enables development
**Depends on**: Phase 2
**Requirements**: FLOW-02, FLOW-03, UI-04
**Success Criteria** (what must be TRUE):
  1. User can enter bullet-point topics before confirming presence
  2. Research agents gather web information on submitted topics during prep phase
  3. "Simulate political debate" test button generates realistic conversation for development
  4. Topic context is available to moderator when session begins
**Plans**: 3 plans

Plans:
- [ ] 07-01-PLAN.md — Topic input UI in UserPanel during confirming phase
- [ ] 07-02-PLAN.md — Prep phase with Tavily research and context injection
- [ ] 07-03-PLAN.md — Political debate test button and simulation presets

## Progress

**Execution Order:**
Phases 1-4 are critical path (sequential). Phases 5-7 can run in parallel after Phase 2.
Recommended order: 1 -> 2 -> 3 -> 4 (then 5, 6, 7 as capacity allows)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Core Infrastructure | 3/3 | COMPLETE | 2026-02-01 |
| 2. Supervisor & Real-Time | 3/3 | COMPLETE | 2026-02-01 |
| 3. Conversation Flow | 3/3 | COMPLETE | 2026-02-01 |
| 4. Intervention System | 4/4 | COMPLETE | 2026-02-01 |
| 5. Fact-Checking | 0/3 | PLANNED | - |
| 6. Audio Output | 0/2 | PLANNED | - |
| 7. Prep Phase & Testing | 0/3 | PLANNED | - |

---
*Roadmap created: 2026-02-01*
*Last updated: 2026-02-01 (Phase 7 planned)*
