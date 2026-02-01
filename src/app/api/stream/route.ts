import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { sessionStore } from "@/lib/session/store";
import { HumanMessage } from "@langchain/core/messages";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const streamRequestSchema = z.object({
  message: z.string().min(1),
  sessionId: z.string().uuid(),
  userId: z.string().min(1),
  side: z.enum(["left", "right"]),
});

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
