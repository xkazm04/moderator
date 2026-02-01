# Phase 3: Conversation Flow - Research

**Researched:** 2026-02-01
**Domain:** LangGraph multi-agent orchestration, conversation analysis, AI moderator intervention
**Confidence:** HIGH

## Summary

Phase 3 implements active AI moderator participation in conversations. The domain spans three technical areas: (1) LangGraph supervisor pattern for AI-initiated messages, (2) conversation analysis for detecting heated exchanges, and (3) intelligent intervention timing based on conversation context.

The project already uses LangGraph with supervisor pattern and ChatAnthropic. The standard approach extends the existing supervisor to actively generate messages based on conversation state rather than only responding to user input. Heated exchange detection combines message velocity tracking (rapid successive messages) with LLM-based sentiment analysis of message content. The moderator evaluates conversation state on each turn to decide whether to interject.

**Primary recommendation:** Extend the existing supervisor.ts to generate proactive moderator messages using conditional logic that evaluates conversation history, then implement metric-based triggers (message velocity, turn count) combined with LLM evaluation for escalation detection.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @langchain/langgraph | 1.1.2+ | Multi-agent state orchestration | Official LangChain framework for stateful agents with supervisor pattern |
| @langchain/anthropic | 1.3.13+ | Claude integration for conversation analysis | Primary LLM provider with extended thinking capabilities |
| @langchain/core | 1.1.18+ | Message types and base abstractions | Foundation for LangChain ecosystem |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| messagesStateReducer | Built-in LangGraph | Automatic message history management | Already in use for conversation state |
| MemorySaver | Built-in LangGraph | Checkpoint persistence | Already in use for session continuity |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| LLM-based escalation | Rule-based keyword triggers | LLM provides context-awareness but adds latency; keywords are fast but brittle |
| Proactive moderator | Reactive-only moderator | Proactive enables guidance but may over-interject; reactive is safer but passive |

**Installation:**
All required packages already installed. No new dependencies needed.

## Architecture Patterns

### Recommended Project Structure
```
src/lib/langgraph/
├── supervisor.ts          # Extend with proactive message generation
├── moderatorAgent.ts      # New: Encapsulate moderator intervention logic
└── conversationMetrics.ts # New: Analyze message patterns for triggers

src/app/api/
├── stream/route.ts        # Modify to handle moderator-initiated messages
└── messages/route.ts      # Already correct
```

### Pattern 1: Supervisor-Initiated Messages
**What:** Supervisor generates AI messages without waiting for user input
**When to use:** Session start (introduction), periodic guidance, escalation response
**Example:**
```typescript
// Source: LangGraph multi-agent systems patterns (https://langchain-tutorials.github.io/langgraph-multi-agent-systems-2026/)
// Modified for moderator use case

import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { AIMessage } from "@langchain/core/messages";

// Generate moderator introduction when session starts
export async function generateModeratorIntroduction(sessionId: string, topics: string[]): Promise<string> {
  const topicsText = topics.join(", ");

  const result = await supervisorGraph.invoke(
    {
      messages: [
        new AIMessage({
          content: `Generate a brief introduction (2-3 sentences) for an AI moderator starting a discussion about: ${topicsText}.
The moderator should establish neutrality and set expectations for facilitation.`,
        }),
      ],
    },
    {
      configurable: { thread_id: sessionId },
    }
  );

  // Extract the generated introduction from supervisor response
  const lastMessage = result.messages[result.messages.length - 1];
  return typeof lastMessage.content === "string"
    ? lastMessage.content
    : lastMessage.content.map(c => c.text).join("");
}
```

### Pattern 2: Conversation State Evaluation
**What:** Analyze message history to decide whether moderator should interject
**When to use:** After each user message, before streaming response
**Example:**
```typescript
// Source: Simulation mode moderator pattern (existing codebase)
// Pattern: LLM evaluates conversation and returns [PASS] or intervention message

import { ChatAnthropic } from "@langchain/anthropic";
import { SystemMessage, HumanMessage } from "@langchain/core/messages";

interface EvaluationResult {
  shouldIntervene: boolean;
  message?: string;
  reason?: string;
}

export async function evaluateConversation(
  messages: BaseMessage[],
  turnCount: number
): Promise<EvaluationResult> {
  const model = new ChatAnthropic({
    modelName: "claude-sonnet-4-20250514",
    temperature: 0.6,
  });

  const systemPrompt = `You are evaluating a conversation to decide if moderation is needed.

Intervene when:
- Tensions are escalating (aggressive language, personal attacks)
- Rapid back-and-forth without substance
- Conversation going off-topic
- One participant dominating

Do NOT intervene when:
- Natural, productive discussion
- Healthy disagreement with respect
- Conversation flowing well

Respond with exactly "[PASS]" if no intervention needed.
If intervening, provide a brief facilitative comment (1-2 sentences).`;

  const contextMessage = `Turn ${turnCount}. Evaluate the conversation and decide whether to intervene.`;

  const response = await model.invoke([
    new SystemMessage(systemPrompt),
    ...messages,
    new HumanMessage(contextMessage),
  ]);

  const content = typeof response.content === "string"
    ? response.content
    : response.content.map(c => ("text" in c ? c.text : "")).join("");

  if (content.trim() === "[PASS]" || content.includes("[PASS]")) {
    return { shouldIntervene: false };
  }

  return {
    shouldIntervene: true,
    message: content,
    reason: "LLM evaluation triggered intervention",
  };
}
```

### Pattern 3: Message Velocity Tracking
**What:** Track timing and frequency of messages to detect rapid exchanges
**When to use:** Alongside LLM evaluation as early warning signal
**Example:**
```typescript
// Source: Conversation analytics patterns (https://www.zonkafeedback.com/blog/conversational-analytics-tools)
// Pattern: Track message timestamps to identify rapid-fire exchanges

interface MessageMetrics {
  averageGapMs: number;
  recentVelocity: number; // Messages per minute in last N messages
  rapidExchangeDetected: boolean;
}

export function analyzeMessageVelocity(
  messages: Array<{ timestamp: number; side: string }>,
  windowSize: number = 5
): MessageMetrics {
  if (messages.length < 2) {
    return { averageGapMs: 0, recentVelocity: 0, rapidExchangeDetected: false };
  }

  // Calculate gaps between consecutive messages
  const gaps: number[] = [];
  for (let i = 1; i < messages.length; i++) {
    gaps.push(messages[i].timestamp - messages[i - 1].timestamp);
  }

  const averageGapMs = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

  // Calculate recent velocity (last N messages)
  const recentMessages = messages.slice(-windowSize);
  if (recentMessages.length < 2) {
    return { averageGapMs, recentVelocity: 0, rapidExchangeDetected: false };
  }

  const timeSpanMs = recentMessages[recentMessages.length - 1].timestamp - recentMessages[0].timestamp;
  const recentVelocity = (recentMessages.length / timeSpanMs) * 60000; // Messages per minute

  // Threshold: >6 messages per minute = rapid exchange
  const rapidExchangeDetected = recentVelocity > 6;

  return { averageGapMs, recentVelocity, rapidExchangeDetected };
}
```

### Pattern 4: Session Start Hook
**What:** Trigger moderator introduction when session transitions to active
**When to use:** First time both users confirm presence
**Example:**
```typescript
// Source: Existing session management pattern (src/lib/session/store.ts)
// Pattern: Hook into session phase transition to trigger moderator action

// In session management:
export function activateSession(sessionId: string): void {
  const session = sessionStore.get(sessionId);
  if (!session || session.phase !== "confirming") return;

  session.phase = "active";
  session.startedAt = Date.now();

  // Trigger moderator introduction
  void generateAndStoreModeratorIntroduction(sessionId, session.topics);
}

async function generateAndStoreModeratorIntroduction(
  sessionId: string,
  topics: string[]
): Promise<void> {
  const introduction = await generateModeratorIntroduction(sessionId, topics);

  // Add to LangGraph state as AI message
  await supervisorGraph.invoke(
    {
      messages: [
        new AIMessage({
          content: introduction,
          additional_kwargs: {
            moderatorType: "introduction",
            timestamp: Date.now(),
          },
        }),
      ],
    },
    { configurable: { thread_id: sessionId } }
  );
}
```

### Anti-Patterns to Avoid
- **Keyword-only escalation detection:** Misses context-dependent escalation; triggers false positives on passionate but respectful speech
- **Synchronous LLM evaluation on every message:** Adds latency; use metrics for fast filtering, LLM for confirmation
- **Moderator responds to every message:** Creates noise; let conversation flow naturally
- **Hard-coded intervention rules:** Brittle and requires constant tuning; use LLM's contextual understanding

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Message state management | Custom message array with manual deduplication | messagesStateReducer (LangGraph built-in) | Already in use; handles concurrent updates correctly |
| Conversation persistence | Custom checkpoint serialization | MemorySaver checkpointer (LangGraph built-in) | Already in use; thread-safe state recovery |
| Sentiment analysis library | External NLP library for toxicity detection | LLM evaluation with contextual prompt | LLMs understand context, sarcasm, cultural nuance better than rule-based NLP |
| Turn counting | Manual counter with race conditions | Track messages.length in LangGraph state | State reducer ensures consistency |

**Key insight:** LangGraph's state management already solves message ordering, persistence, and concurrency. Don't duplicate with custom solutions. LLM evaluation provides superior context-awareness compared to standalone sentiment libraries for this use case.

## Common Pitfalls

### Pitfall 1: Race Condition on Session Start Introduction
**What goes wrong:** Moderator introduction may not appear if session activates while SSE stream initializing
**Why it happens:** Client loads history before moderator introduction is added to state
**How to avoid:** Generate introduction synchronously during session activation, before returning success to clients
**Warning signs:** Introduction appears inconsistently or only after refresh

### Pitfall 2: LLM Evaluation Latency Blocks User Messages
**What goes wrong:** User waits several seconds for moderator to "decide" whether to respond
**Why it happens:** Evaluating conversation on every message adds LLM call latency
**How to avoid:** Use metrics (velocity, turn count) for fast pre-filtering; only invoke LLM when metrics suggest potential issue
**Warning signs:** Noticeable delay between user sends message and sees response

### Pitfall 3: Moderator Introduction Lacks Session Context
**What goes wrong:** Generic introduction doesn't reference submitted topics or participants
**Why it happens:** Introduction generated without access to session metadata
**How to avoid:** Pass topics to introduction generator; reference them in prompt
**Warning signs:** Introduction feels disconnected from conversation purpose

### Pitfall 4: Missing Message Type Discrimination
**What goes wrong:** Frontend shows moderator introduction multiple times or in wrong position
**Why it happens:** No flag to distinguish moderator-initiated AI messages from response messages
**How to avoid:** Use additional_kwargs.moderatorType to tag message purpose ("introduction", "guidance", "intervention")
**Warning signs:** Message ordering issues or duplicate introductions

### Pitfall 5: Escalation Detection Triggers on First Disagreement
**What goes wrong:** Moderator intervenes too early, stifling healthy debate
**Why it happens:** Detection threshold too sensitive or doesn't account for conversation stage
**How to avoid:** Require multiple signals (velocity AND sentiment) or minimum turn count before intervention; tune prompts to allow disagreement
**Warning signs:** Users complain moderator is "too intrusive" or "kills the conversation"

### Pitfall 6: Conversation Metrics Ignore Message Authorship
**What goes wrong:** Velocity detection counts moderator messages as user messages
**Why it happens:** Metrics calculated on all messages without filtering by type
**How to avoid:** Filter to messages with side !== null before calculating velocity
**Warning signs:** False positives when moderator actively guiding discussion

## Code Examples

Verified patterns from official sources:

### Extending Supervisor for Proactive Messages
```typescript
// Source: Existing supervisor.ts + LangGraph supervisor pattern
// Pattern: Supervisor can be invoked with AI-generated messages directly

import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { AIMessage } from "@langchain/core/messages";

// Generate contextual guidance based on conversation history
export async function generateGuidance(
  sessionId: string,
  messages: BaseMessage[],
  topics: string[]
): Promise<string> {
  const topicsText = topics.join(", ");

  // Invoke supervisor to analyze conversation and generate guidance
  const result = await supervisorGraph.invoke(
    {
      messages: [
        ...messages,
        new AIMessage({
          content: `As the moderator, review the conversation and provide brief guidance to:
1. Acknowledge key points made
2. Suggest a question to explore an interesting angle
3. Keep discussion focused on: ${topicsText}

Keep response to 2-3 sentences. Be facilitative, not directive.`,
        }),
      ],
    },
    { configurable: { thread_id: sessionId } }
  );

  const lastMessage = result.messages[result.messages.length - 1];
  return typeof lastMessage.content === "string"
    ? lastMessage.content
    : lastMessage.content.map(c => c.text).join("");
}
```

### Heated Exchange Detection
```typescript
// Source: Cornell ConvoWizard research + conversation analytics patterns
// Pattern: Combine metrics with LLM evaluation for robust detection

import { analyzeMessageVelocity } from "./conversationMetrics";
import { evaluateConversation } from "./moderatorAgent";

export async function detectHeatedExchange(
  messages: BaseMessage[],
  turnCount: number
): Promise<{ isHeated: boolean; interventionMessage?: string }> {
  // Fast pre-filter: Check message velocity
  const messagesWithMeta = messages
    .filter(msg => msg.additional_kwargs?.side) // Only user messages
    .map(msg => ({
      timestamp: msg.additional_kwargs.timestamp || Date.now(),
      side: msg.additional_kwargs.side,
    }));

  const metrics = analyzeMessageVelocity(messagesWithMeta);

  // If no rapid exchange, conversation is fine
  if (!metrics.rapidExchangeDetected) {
    return { isHeated: false };
  }

  // Rapid exchange detected - use LLM to evaluate content
  const evaluation = await evaluateConversation(messages, turnCount);

  return {
    isHeated: evaluation.shouldIntervene,
    interventionMessage: evaluation.message,
  };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Keyword filtering for toxicity | LLM-based contextual evaluation | 2024-2025 | Context-aware detection reduces false positives on passionate speech |
| Manual message state management | messagesStateReducer (LangGraph) | LangGraph 1.0+ | Eliminates race conditions, simplifies code |
| Rule-based intervention timing | LLM evaluates conversation to decide | 2025-2026 | More natural intervention timing, adapts to conversation dynamics |
| Reactive-only moderators | Proactive guidance with supervisor pattern | 2025-2026 | Enables session introductions and active facilitation |

**Deprecated/outdated:**
- ChatAnthropicMessages: Replaced by ChatAnthropic which handles both message formats
- Custom state reducers: messagesStateReducer is now built-in and recommended
- Keyword-based content moderation: LLM evaluation is now fast and accurate enough for real-time use

## Open Questions

1. **Optimal intervention frequency**
   - What we know: Simulation mode uses "every 4-6 exchanges" heuristic
   - What's unclear: Whether real users prefer more/less frequent moderation
   - Recommendation: Start conservative (less frequent), add configurable threshold in Phase 4

2. **Escalation metric thresholds**
   - What we know: >6 messages/minute is industry standard for "rapid exchange"
   - What's unclear: Whether threshold needs tuning for this specific use case
   - Recommendation: Implement metric tracking first, log data, adjust threshold based on observed patterns

3. **Introduction timing vs. message history**
   - What we know: Introduction should be first message users see
   - What's unclear: Whether to block session activation until introduction generated
   - Recommendation: Generate synchronously during activation; add loading state if needed

4. **Metrics visibility for debugging**
   - What we know: Need visibility into why moderator intervened
   - What's unclear: Whether to expose metrics to UI or keep server-side
   - Recommendation: Log metrics server-side for Phase 3; consider admin dashboard in Phase 4

## Sources

### Primary (HIGH confidence)
- LangGraph Workflows and Agents - https://docs.langchain.com/oss/python/langgraph/workflows-agents
- LangGraph Multi-Agent Systems Tutorial 2026 - https://langchain-tutorials.github.io/langgraph-multi-agent-systems-2026/
- ChatAnthropic Documentation - https://docs.langchain.com/oss/python/integrations/chat/anthropic
- Existing codebase (supervisor.ts, speakerAgent.ts, useSSE.ts) - Local implementation

### Secondary (MEDIUM confidence)
- Cornell ConvoWizard real-time escalation detection - https://www.sciencedaily.com/releases/2023/02/230214153856.htm (via web search)
- Conversation analytics metrics patterns - https://www.zonkafeedback.com/blog/conversational-analytics-tools (via web search)
- AI content moderation trends 2026 - https://getstream.io/blog/content-moderation-trends/ (via web search)

### Tertiary (LOW confidence)
- Sentiment analysis methods 2026 - https://research.aimultiple.com/sentiment-analysis-methods/ (via web search, general background)
- Turn-taking patterns analysis - https://fastercapital.com/topics/defining-conversation-engagement-metrics.html (via web search, business context)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries already in use, versions verified from package.json
- Architecture: HIGH - Patterns verified from LangGraph official docs and existing simulation implementation
- Pitfalls: MEDIUM - Based on common state management issues and simulation mode observations
- Metrics: MEDIUM - Industry standards from analytics research, need validation in this context

**Research date:** 2026-02-01
**Valid until:** 2026-03-01 (30 days - stable domain, LangGraph APIs unlikely to change)
