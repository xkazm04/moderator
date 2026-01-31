# Moderator

## What This Is

An AI-moderated conversation platform where two people can discuss topics with an intelligent moderator that actively guides the dialogue, fact-checks claims silently, and intervenes when conversations become chaotic. Built with NextJS/Tailwind frontend and LangGraph-powered agent architecture on the server.

## Core Value

Keep conversations honest, factual, and focused on solutions rather than empty words — with an AI moderator that has real-time research capabilities and can enforce civility.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Three-panel UI layout (User A left, Moderator center silhouette, User B right)
- [ ] Users can join conversation by taking one of two available slots
- [ ] Users can enter bullet-point topics before confirming presence
- [ ] Research agents gather web information on topics during prep phase
- [ ] Both users confirm presence via button click to start session
- [ ] AI moderator introduces itself and begins guiding conversation
- [ ] Text-based messaging between participants (audio prep)
- [ ] Moderator actively guides conversation based on submitted topics
- [ ] Silent fact-checking via sub-agent with web search capability
- [ ] Moderator surfaces fact-check findings at appropriate moments
- [ ] Moderator can mute users (disable input) when intervention needed
- [ ] Moderator can unmute and restore conversation flow
- [ ] "Simulate political debate" test button for development
- [ ] ElevenLabs integration for moderator audio responses
- [ ] Conversation memory maintained throughout session
- [ ] LangGraph orchestrator with parallel sub-agents (fact-check, research, flow analysis)

### Out of Scope

- Actual video/audio capture from users — text input simulates speech for v1
- User authentication/accounts — anonymous slot-based joining
- Persistent conversation history across sessions — in-memory only
- Mobile-optimized UI — desktop-first for v1
- Multiple concurrent conversation rooms — single room for v1

## Context

**Use case:** Political or contentious discussions where an impartial AI moderator can help keep things civil and factual. The text-based version is a stepping stone toward full audio moderation.

**UI concept:** Clean three-panel layout. Left and right panels for the two participants with their chat interfaces. Center panel features the AI moderator represented by a silhouette — a distinct visual presence that's clearly "in the room" but not human.

**Agent architecture:** LangGraph-based system with:
- Main moderator agent (orchestrator) — manages conversation flow, decides when to intervene
- Fact-check sub-agent — flags claims, researches via web search, reports findings
- Topic research agent — gathers background info during prep phase
- Conversation flow analysis — tracks who's speaking, detects chaos/escalation

**Intervention mechanics:**
- Passive: Silent flagging of claims, corrections surfaced at natural pauses
- Active: Mute participants (disable text input), take over conversation, restore order, unmute

## Constraints

- **Tech stack**: NextJS + Tailwind + LangChain/LangGraph + ElevenLabs API
- **Real-time**: Must feel responsive — fast audio reactions from moderator
- **API keys**: Will need ElevenLabs API key and LLM provider key (likely OpenAI/Anthropic)
- **Web search**: Fact-checking requires web search tool integration

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Text-first, audio later | Simpler to build and test conversation mechanics before adding audio complexity | — Pending |
| LangGraph for agents | Native support for parallel agents, state management, conversation memory | — Pending |
| Silhouette for moderator | Distinct visual presence without uncanny valley of avatar, clearly non-human | — Pending |
| Literal muting (disable input) | Enforces moderator authority, prevents chaos, clean UX signal | — Pending |

---
*Last updated: 2025-01-31 after initialization*
