import { simulationStore } from "@/lib/simulation/store";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Schema for speaker configuration
const speakerConfigSchema = z.object({
  name: z.string().min(1),
  characteristics: z.string().min(1),
});

// Schema for simulation configuration
const simulationConfigSchema = z.object({
  topics: z.array(z.string().min(1)).min(1),
  speakerA: speakerConfigSchema,
  speakerB: speakerConfigSchema,
});

// Schema for create action
const createActionSchema = z.object({
  action: z.literal("create"),
  config: simulationConfigSchema,
});

// Schema for control actions (start, continue, stop)
const controlActionSchema = z.object({
  action: z.enum(["start", "continue", "stop"]),
  simulationId: z.string().uuid(),
});

// Union of all action schemas
const requestSchema = z.union([createActionSchema, controlActionSchema]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parseResult = requestSchema.safeParse(body);

    if (!parseResult.success) {
      return Response.json(
        { error: "Invalid request", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const data = parseResult.data;

    if (data.action === "create") {
      // Create new simulation
      const simulation = simulationStore.create(data.config);
      return Response.json({
        simulationId: simulation.id,
        status: simulation.status,
      });
    }

    // Get simulation for control actions
    const simulation = simulationStore.get(data.simulationId);
    if (!simulation) {
      return Response.json({ error: "Simulation not found" }, { status: 404 });
    }

    switch (data.action) {
      case "start": {
        const updated = simulationStore.start(data.simulationId);
        if (!updated) {
          return Response.json(
            { error: "Cannot start simulation - invalid state" },
            { status: 400 }
          );
        }
        return Response.json({
          status: updated.status,
          turnCount: updated.turnCount,
        });
      }

      case "continue": {
        const updated = simulationStore.continue(data.simulationId);
        if (!updated) {
          return Response.json(
            { error: "Cannot continue simulation - invalid state" },
            { status: 400 }
          );
        }
        return Response.json({
          status: updated.status,
          turnCount: updated.turnCount,
        });
      }

      case "stop": {
        const updated = simulationStore.stop(data.simulationId);
        if (!updated) {
          return Response.json(
            { error: "Cannot stop simulation - invalid state" },
            { status: 400 }
          );
        }
        return Response.json({
          status: updated.status,
          turnCount: updated.turnCount,
          endTime: updated.endTime,
        });
      }

      default:
        return Response.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    console.error("Simulation API error:", error);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const simulationId = searchParams.get("simulationId");

  if (!simulationId) {
    return Response.json(
      { error: "simulationId is required" },
      { status: 400 }
    );
  }

  const simulation = simulationStore.get(simulationId);
  if (!simulation) {
    return Response.json({ error: "Simulation not found" }, { status: 404 });
  }

  return Response.json({
    id: simulation.id,
    status: simulation.status,
    config: simulation.config,
    turnCount: simulation.turnCount,
    messageCount: simulation.messages.length,
    createdAt: simulation.createdAt,
    startTime: simulation.startTime,
    endTime: simulation.endTime,
  });
}
