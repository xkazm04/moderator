import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { sessionStore } from "@/lib/session/store";
import { HumanMessage, BaseMessage } from "@langchain/core/messages";
import { z } from "zod";
import { detectHeatedExchange } from "@/lib/langgraph/conversationMetrics";
import { evaluateConversation } from "@/lib/langgraph/moderatorAgent";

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

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial connection event
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`)
        );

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
        if (heatedResult.isHeated && heatedResult.interventionMessage) {
          sendModeratorMessage(
            controller,
            encoder,
            "intervention",
            heatedResult.interventionMessage
          );
        }

        // 2. Check for contextual guidance (every GUIDANCE_INTERVAL turns)
        // Only if no intervention was sent (avoid double-moderating)
        if (!heatedResult.isHeated) {
          const lastTurn = lastGuidanceTurn.get(sessionId) || 0;
          if (turnCount - lastTurn >= GUIDANCE_INTERVAL && turnCount >= GUIDANCE_INTERVAL) {
            // Time for periodic content evaluation
            const evaluation = await evaluateConversation(messages, turnCount);
            if (evaluation.shouldIntervene && evaluation.message) {
              sendModeratorMessage(
                controller,
                encoder,
                "guidance",
                evaluation.message
              );
            }
            // Update last guidance turn regardless of whether we intervened
            lastGuidanceTurn.set(sessionId, turnCount);
          }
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
