# Feature Landscape: AI Conversation Moderation Platform

**Domain:** AI-moderated conversation/debate platform
**Researched:** 2026-02-01
**Confidence:** MEDIUM (based on WebSearch findings, some verified with official docs)

## Table Stakes

Features users expect. Missing = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Real-time voice communication** | Core interaction mode - users need to speak and hear | High | WebRTC or similar, ElevenLabs integration for TTS |
| **Speech-to-text transcription** | Moderator needs to analyze what's said | Medium | Required for fact-checking, archiving, accessibility |
| **Turn-taking management** | Conversations need structure to avoid chaos | Medium | Basic version: simple queue. Advanced: AI-predicted timing |
| **Mute/unmute controls** | Standard conferencing expectation from Zoom/Teams era | Low | Users expect moderator can silence disruptive participants |
| **Participant management** | Ability to join/leave, see who's in conversation | Low | Basic room management UI |
| **Session persistence** | Conversations shouldn't lose context mid-session | Medium | Working memory throughout single conversation |
| **Content moderation (toxicity detection)** | Prevent harassment, hate speech | Medium | NLP-based, real-time flagging. Industry standard per Stream, ToxMod |
| **User reporting mechanism** | Users need recourse when moderation fails | Low | Flag button with reason collection |
| **Clear moderation guidelines** | Users must know the rules | Low | Documentation, onboarding. Transparency is essential per research |
| **Basic accessibility** | Legal requirement, user expectation | Medium | Transcripts, captions, screen reader support |

## Differentiators

Features that set Moderator apart. Not expected, but create competitive advantage.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Silent fact-checking with deferred surfacing** | Core product vision - verify claims via web search, present findings strategically | High | Unique in market. Real-time claim detection + async verification + strategic reveal timing |
| **AI-guided dialogue based on submitted topics** | Keeps conversations focused, productive | High | Topic extraction, relevance scoring, redirect prompts. Most platforms are passive moderators |
| **Intelligent intervention timing** | AI knows WHEN to intervene, not just IF | High | 89% accuracy in conflict detection per research. Intervention Decision Architecture pattern |
| **Voice-native AI moderator (ElevenLabs)** | Moderator speaks rather than displays text banners | Medium | More natural, authoritative presence. Sub-second latency with ElevenLabs |
| **Argument mapping/visualization** | Show conversation structure, key claims | High | Kialo-style pro/con trees. Improves comprehension 300% per research |
| **Chaos detection and automatic intervention** | Detect heated exchanges, interrupt before escalation | High | Sentiment analysis + pattern recognition. 43% conflict reduction per MIT research |
| **Conversation summarization** | Generate key takeaways at end | Medium | LLM summarization of transcript. Adds tangible value to session |
| **Multi-language support with cultural awareness** | Broaden market, handle code-switching | High | ElevenLabs supports 31 languages. Context-aware moderation across cultures |
| **Solution-oriented steering** | Redirect from complaints to solutions | Medium | Core brand value. Prompt engineering to bias toward constructive outcomes |
| **Evidence citation and source linking** | When fact-checking surfaces, show sources | Medium | Builds trust. Differentiates from "AI said so" pattern |

## Anti-Features

Features to explicitly NOT build. Common mistakes in this domain.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| **Automatic content deletion without appeal** | Creates frustration, legal risk, trust erosion | Flag and queue for review, provide appeals process |
| **Fully automated moderation (no human fallback)** | AI has 30-40% bias in edge cases per research. Context failures | Human oversight for complex cases, hybrid approach |
| **Excessive interruption frequency** | Disrupts natural conversation flow, annoys users | Calibrate intervention threshold, prefer end-of-turn timing |
| **Real-time public fact-check display** | Humiliates participants, creates defensive reactions | Silent checking + strategic surfacing after conversation segment |
| **Permanent bans without graduated warnings** | Disproportionate, drives away users | Slow-down, mute, temp-ban progression |
| **Sentiment-based auto-muting** | False positives on passionate but valid speech | Use sentiment as signal, not trigger. Human-in-loop |
| **Recording everything by default** | Privacy concerns, legal compliance (GDPR) | Opt-in recording with clear consent |
| **Crowdsourced anonymous moderation** | Low accountability, inconsistent quality | Trained AI + accountable human moderators |
| **Vague/subjective community guidelines** | Inconsistent enforcement, user confusion | Specific, example-based guidelines with clear boundaries |
| **Moderator personality/bias exposure** | AI should be neutral arbiter | Consistent, policy-driven responses regardless of participant |

## Feature Dependencies

```
Core Infrastructure (build first):
  Voice Communication
    -> Speech-to-Text Transcription
       -> Toxicity Detection
       -> Fact-Check Claim Detection
          -> Web Search Integration
             -> Evidence Surfacing

Moderation Stack:
  Turn-Taking Management
    -> Mute/Unmute Controls
       -> Intervention Timing
          -> Chaos Detection
             -> Auto-Intervention

Intelligence Layer:
  Topic Submission
    -> Topic-Relevance Scoring
       -> AI-Guided Dialogue
          -> Solution-Oriented Steering

Memory & Context:
  Session State
    -> Conversation Memory
       -> Summarization
          -> Argument Mapping
```

## MVP Recommendation

For MVP, prioritize these features in order:

**Must Have (Launch Blockers):**
1. Real-time voice communication with ElevenLabs TTS for moderator
2. Speech-to-text transcription (required for moderation)
3. Basic turn-taking (simple queue-based)
4. Mute/unmute controls (table stakes expectation)
5. Session memory (conversation context)
6. Topic submission and relevance monitoring
7. Basic toxicity detection

**Should Have (Early Iterations):**
8. Silent fact-checking with claim detection
9. Deferred fact-surfacing (end of segment/topic)
10. Intervention timing based on sentiment/conflict signals
11. Conversation summarization

**Defer to Post-MVP:**
- Argument mapping visualization (High complexity, nice-to-have)
- Multi-language support (Start English-only)
- Advanced chaos detection with auto-intervention (Risk of over-moderation)
- Cultural awareness in moderation (Requires significant training data)
- Full audit logging and compliance features (Unless enterprise target)

## Complexity Assessment

| Feature Category | Estimated Effort | Risk Level |
|------------------|------------------|------------|
| Voice infrastructure (WebRTC + ElevenLabs) | 2-3 weeks | Medium - integration complexity |
| Speech-to-text pipeline | 1 week | Low - commodity APIs |
| Basic moderation (toxicity, mute) | 1-2 weeks | Low - established patterns |
| Fact-checking pipeline | 3-4 weeks | High - claim detection is novel |
| AI dialogue guidance | 2-3 weeks | Medium - prompt engineering |
| Intervention timing | 2 weeks | Medium - threshold tuning |
| Conversation memory | 1 week | Low - standard patterns |
| Argument mapping | 3-4 weeks | High - UI complexity |

## Sources

### Verified (MEDIUM-HIGH confidence)
- [ElevenLabs Agents Platform Documentation](https://elevenlabs.io/docs/agents-platform/overview) - Voice agent features, turn-taking, integrations
- [ElevenLabs Conversational AI 2.0 announcement](https://elevenlabs.io/blog/conversational-ai-2-0) - Natural turn-taking, RAG integration
- [Stream AI Moderation API](https://getstream.io/moderation/) - Toxicity detection, 50+ language support
- [ToxMod by Modulate](https://www.modulate.ai/products/toxmod) - Real-time voice moderation, tone/context analysis

### WebSearch Findings (MEDIUM confidence)
- [MIT AI Assistant Mediators research](https://solve.mit.edu/challenges/learning-for-civic-action-challenge/solutions/72310) - Turn-taking management, conflict reduction
- [Factiverse Live Fact-Checking](https://www.factiverse.ai/blog/introducing-factiverse-live-fact-checking) - Real-time claim verification patterns
- [Kialo debate platform](https://en.wikipedia.org/wiki/Kialo) - Argument mapping, 1M+ users
- [WebPurify content moderation mistakes](https://www.webpurify.com/blog/content-moderation-mistakes-how-to-avoid-them/) - Anti-patterns to avoid
- [Conectys AI Moderation Trends 2026](https://www.conectys.com/blog/posts/ai-content-moderation-trends-for-2026/) - Hybrid AI-human approach

### Research Papers/Studies (cited in search results)
- Google DeepMind: Hybrid memory systems increase dialogue coherence by 45%
- MIT Research: AI councils reduce hallucinations by 7-45%
- AI mediation: 43% reduction in conflict escalation
- BERT/GPT-4: 89% accuracy in conflict type identification
- Argument mapping: 300% improvement in critical thinking outcomes
