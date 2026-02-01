import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { sessionStore } from "@/lib/session/store";
import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { z } from "zod";
import { detectHeatedExchange } from "@/lib/langgraph/conversationMetrics";
import { evaluateConversation, selectInterventionLevel } from "@/lib/langgraph/moderatorAgent";
import { recordMute, recordUnmute } from "@/lib/langgraph/interventionHistory";
import { extractClaims } from "@/lib/langgraph/claimExtractor";
import { verifyClaim } from "@/lib/langgraph/factCheckVerifier";
import {
  updateLastMessageTime,
  addPendingFactCheck,
  releasePendingFactChecks,
} from "@/lib/langgraph/factCheckQueue";
import { FactCheckEvent } from "@/lib/langgraph/factCheckTypes";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const streamRequestSchema = z.object({
  message: z.string().min(1),
  sessionId: z.string().uuid(),
  userId: z.string().min(1),
  side: z.enum(["left", "right"]),
});

// Track last guidance turn per session to avoid over-moderation
const lastGuidanceTurn: Map<string, number> = new Map();

// Guidance interval: evaluate every 4-6 exchanges (use 5 as midpoint)
const GUIDANCE_INTERVAL = 5;

/**
 * Send mute state change event to all session participants
 */
function sendMuteStateEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  targetUserId: string,
  targetSide: "left" | "right",
  muted: boolean,
  reason: string
) {
  const data = {
    type: "mute_state_change",
    targetUserId,
    targetSide,
    muted,
    reason,
    timestamp: Date.now(),
  };
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
}

/**
 * Send a moderator message event to the stream
 */
function sendModeratorMessage(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  moderatorType: "intervention" | "guidance",
  content: string
) {
  const data = {
    type: "moderator",
    moderatorType,
    content,
  };
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
}

/**
 * Send a fact-check event to the stream
 */
function sendFactCheckEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  factCheck: {
    claim: string;
    verdict: string;
    summary: string;
    sources: Array<{ title: string; url: string }>;
  }
) {
  const event: FactCheckEvent = {
    type: "fact_check",
    claim: factCheck.claim,
    verdict: factCheck.verdict as "supported" | "refuted" | "inconclusive",
    summary: factCheck.summary,
    sources: factCheck.sources,
    timestamp: Date.now(),
  };
  controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
}

/**
 * Process claims in background - extract claims and verify them.
 * Results are queued for release during conversation pauses.
 */
async function processClaimsInBackground(
  sessionId: string,
  message: string,
  timestamp: number
): Promise<void> {
  try {
    const claims = await extractClaims(message, timestamp);
    for (const claim of claims) {
      // Skip low confidence claims
      if (claim.confidence === "low") continue;

      const result = await verifyClaim(claim.text);
      // Only queue if verification succeeded with sources
      if (result) {
        addPendingFactCheck(sessionId, claim.text, result, timestamp);
      }
    }
  } catch (error) {
    console.error("Background fact-check failed:", error);
    // Silent failure - don't block conversation
  }
}

/**
 * Get current message history from LangGraph state
 */
async function getMessageHistory(sessionId: string): Promise<BaseMessage[]> {
  try {
    const state = await supervisorGraph.getState({ configurable: { thread_id: sessionId } });
    return (state.values?.messages as BaseMessage[]) || [];
  } catch {
    return [];
  }
}

/**
 * Count user turns (messages with side metadata)
 */
function countUserTurns(messages: BaseMessage[]): number {
  return messages.filter((msg) => msg.additional_kwargs?.side).length;
}

export async function POST(request: Request) {
  // Parse and validate request body
  const body = await request.json();
  const parseResult = streamRequestSchema.safeParse(body);

  if (!parseResult.success) {
    return Response.json(
      { error: "Invalid request", details: parseResult.error.flatten() },
      { status: 400 }
    );
  }

  const { message, sessionId, userId, side } = parseResult.data;

  // Validate session exists
  const session = sessionStore.get(sessionId);
  if (!session) {
    return Response.json({ error: "Session not found" }, { status: 404 });
  }

  // Validate session is active
  if (session.phase !== "active") {
    return Response.json({ error: "Session not active" }, { status: 400 });
  }

  // Validate user is in the specified slot
  if (session.slots[side]?.userId !== userId) {
    return Response.json({ error: "User not in session" }, { status: 403 });
  }

  // Check for expired mute and auto-unmute if cooling period has passed
  let autoUnmuted: { side: "left" | "right" } | null = null;
  const muteCheck = sessionStore.checkAndClearExpiredMute(sessionId, userId);
  if (muteCheck.wasExpired && muteCheck.side) {
    // Record unmute in intervention history
    recordUnmute(sessionId, userId);
    // Store for SSE notification inside stream
    autoUnmuted = { side: muteCheck.side };
  }

  // Check if user is muted before processing message
  // Note: If mute was just auto-cleared above, this will return false
  if (sessionStore.isMuted(sessionId, userId)) {
    return Response.json(
      { error: "You are currently muted", code: "USER_MUTED" },
      { status: 403 }
    );
  }

  const encoder = new TextEncoder();

  // Update message timing for pause detection
  updateLastMessageTime(sessionId);
  const messageTimestamp = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial connection event
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`)
        );

        // If user was auto-unmuted, send mute state change event
        if (autoUnmuted) {
          sendMuteStateEvent(
            controller,
            encoder,
            userId,
            autoUnmuted.side,
            false,
            "Cooling period has ended. You may resume messaging."
          );
        }

        // Stream from LangGraph supervisor with user metadata
        const streamResult = await supervisorGraph.stream(
          {
            messages: [
              new HumanMessage({
                content: message,
                additional_kwargs: {
                  userId,
                  side,
                  timestamp: Date.now(),
                },
              }),
            ],
          },
          {
            streamMode: "messages",
            configurable: { thread_id: sessionId },
          }
        );

        for await (const chunk of streamResult) {
          // Extract content from the chunk
          const data = {
            type: "chunk",
            content: chunk,
          };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        }

        // After supervisor response, evaluate conversation for moderator intervention
        // Get current message history including the new message
        const messages = await getMessageHistory(sessionId);
        const turnCount = countUserTurns(messages);

        // 1. Check for heated exchange (fast path with velocity pre-filter)
        const heatedResult = await detectHeatedExchange(messages, turnCount);

        // 2. Use graduated intervention selection
        const intervention = selectInterventionLevel(
          sessionId,
          { shouldIntervene: heatedResult.isHeated, message: heatedResult.interventionMessage },
          heatedResult.isHeated, // rapidExchange
          userId,                // current user as potential aggressor
          side                   // current user's side
        );

        // 3. Act based on intervention level
        if (intervention.level === "mute" && intervention.targetUserId && intervention.targetSide) {
          // Apply mute in session store
          sessionStore.setMuteState(sessionId, intervention.targetUserId, true, intervention.reason);
          recordMute(sessionId, intervention.targetUserId);

          // Send mute event to client
          sendMuteStateEvent(
            controller,
            encoder,
            intervention.targetUserId,
            intervention.targetSide,
            true,
            intervention.reason
          );

          // Also send intervention message
          if (intervention.message) {
            sendModeratorMessage(controller, encoder, "intervention", intervention.message);
          }
        } else if (intervention.level === "active_intervention" && intervention.message) {
          sendModeratorMessage(controller, encoder, "intervention", intervention.message);
        } else if (intervention.level === "verbal_warning" && intervention.message) {
          sendModeratorMessage(controller, encoder, "guidance", intervention.message);
        }

        // 4. Check for contextual guidance (every GUIDANCE_INTERVAL turns)
        // Only if passive observation (avoid double-moderating)
        if (intervention.level === "passive_observation") {
          const lastTurn = lastGuidanceTurn.get(sessionId) || 0;
          if (turnCount - lastTurn >= GUIDANCE_INTERVAL && turnCount >= GUIDANCE_INTERVAL) {
            // Time for periodic content evaluation
            const evaluation = await evaluateConversation(messages, turnCount);
            if (evaluation.shouldIntervene && evaluation.message) {
              sendModeratorMessage(controller, encoder, "guidance", evaluation.message);
            }
            // Update last guidance turn regardless of whether we intervened
            lastGuidanceTurn.set(sessionId, turnCount);
          }
        }

        // 5. Process claims in background (fire-and-forget)
        // Current message is processed, results queued for later release
        void processClaimsInBackground(sessionId, message, messageTimestamp).catch(
          console.error
        );

        // 6. Release pending fact-checks if pause detected
        // Fact-checks from PREVIOUS messages get released if enough time passed
        const pendingFactChecks = releasePendingFactChecks(sessionId);
        for (const fc of pendingFactChecks) {
          sendFactCheckEvent(controller, encoder, {
            claim: fc.claim,
            verdict: fc.result.verdict,
            summary: fc.result.summary,
            sources: fc.result.sources.map((s) => ({ title: s.title, url: s.url })),
          });
        }

        // Send completion event
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "error", error: errorMessage })}\n\n`)
        );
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
