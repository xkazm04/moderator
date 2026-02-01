import { supervisorGraph } from "@/lib/langgraph/supervisor";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

interface ClientMessage {
  id: string;
  content: string;
  side: "left" | "right" | null;
  timestamp: number;
  type: "human" | "ai";
}

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("sessionId");

  if (!sessionId) {
    return Response.json(
      { error: "sessionId query parameter required" },
      { status: 400 }
    );
  }

  try {
    const state = await supervisorGraph.getState({
      configurable: { thread_id: sessionId },
    });

    // No state found or no messages
    if (!state?.values?.messages) {
      return Response.json({ messages: [] });
    }

    const messages: ClientMessage[] = state.values.messages.map(
      (msg: {
        id?: string;
        content: string | { type: string; text?: string }[];
        additional_kwargs?: {
          side?: "left" | "right";
          timestamp?: number;
          userId?: string;
        };
        _getType?: () => string;
      }) => {
        const msgType = msg._getType?.() ?? "unknown";
        const isHuman = msgType === "human";

        // Extract content - handle both string and complex content types
        let content: string;
        if (typeof msg.content === "string") {
          content = msg.content;
        } else if (Array.isArray(msg.content)) {
          content = msg.content
            .filter((c) => c.type === "text")
            .map((c) => c.text ?? "")
            .join("");
        } else {
          content = "";
        }

        return {
          id: msg.id ?? crypto.randomUUID(),
          content,
          side: isHuman ? (msg.additional_kwargs?.side ?? null) : null,
          timestamp: msg.additional_kwargs?.timestamp ?? Date.now(),
          type: isHuman ? "human" : "ai",
        } as ClientMessage;
      }
    );

    return Response.json({ messages });
  } catch (error) {
    // Log error for debugging but return empty array for graceful degradation
    console.error("Failed to retrieve message history:", error);
    return Response.json({ messages: [] });
  }
}
