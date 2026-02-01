import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { sessionStore } from "@/lib/session/store";
import type { Session } from "@/lib/session/types";

export const dynamic = "force-dynamic";

/**
 * Sanitize session for client - hide user IDs, only expose occupied/confirmed status
 */
function sanitizeSession(session: Session) {
  return {
    id: session.id,
    phase: session.phase,
    slots: {
      left: session.slots.left
        ? { occupied: true, confirmed: session.slots.left.confirmed }
        : null,
      right: session.slots.right
        ? { occupied: true, confirmed: session.slots.right.confirmed }
        : null,
    },
    // Include moderator introduction when available (undefined until async generation completes)
    introduction: session.introduction,
    // Include session start time when active
    startedAt: session.startedAt,
  };
}

/**
 * GET /api/session?id={sessionId}
 * Returns sanitized session state
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("id");

  if (!sessionId) {
    return NextResponse.json(
      { error: "Missing session id parameter" },
      { status: 400 }
    );
  }

  const session = sessionStore.get(sessionId);

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json(sanitizeSession(session));
}

// Request schemas
const createSchema = z.object({
  action: z.literal("create"),
});

const joinSchema = z.object({
  action: z.literal("join"),
  sessionId: z.string().min(1),
  slot: z.enum(["left", "right"]),
  userId: z.string().min(1),
});

const confirmSchema = z.object({
  action: z.literal("confirm"),
  sessionId: z.string().min(1),
  userId: z.string().min(1),
});

const requestSchema = z.union([createSchema, joinSchema, confirmSchema]);

/**
 * POST /api/session
 * Handle session actions: create, join, confirm
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parseResult = requestSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parseResult.error.issues },
      { status: 400 }
    );
  }

  const data = parseResult.data;

  switch (data.action) {
    case "create": {
      const session = sessionStore.create();
      return NextResponse.json({ sessionId: session.id });
    }

    case "join": {
      const result = sessionStore.joinSlot(data.sessionId, data.slot, data.userId);
      if (result === null) {
        return NextResponse.json(
          { error: "Session not found" },
          { status: 404 }
        );
      }
      return NextResponse.json(result);
    }

    case "confirm": {
      const result = sessionStore.confirmPresence(data.sessionId, data.userId);
      if (result === null) {
        return NextResponse.json(
          { error: "Session not found" },
          { status: 404 }
        );
      }
      return NextResponse.json(result);
    }
  }
}
