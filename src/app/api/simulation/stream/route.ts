import { simulationStore } from "@/lib/simulation/store";
import { createSimulationOrchestrator } from "@/lib/simulation/graph";
import type { SpeakerMessageEvent, ModeratorMessageEvent } from "@/lib/simulation/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

  if (simulation.status !== "running") {
    return Response.json(
      { error: "Simulation is not running" },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();

  // Create abort controller for cleanup
  const abortController = new AbortController();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial connection event
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "connected", simulationId, timestamp: Date.now() })}\n\n`
          )
        );

        // Create orchestrator
        const orchestrator = createSimulationOrchestrator(simulation.config);

        // Run the simulation burst
        await orchestrator.runBurst(
          simulationId,
          (event: SpeakerMessageEvent | ModeratorMessageEvent) => {
            // Send each message as an SSE event
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
          },
          abortController.signal
        );

        // Get final state
        const finalState = simulationStore.get(simulationId);

        // Send burst complete event
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "burst_complete",
              totalTurns: finalState?.turnCount ?? 0,
              status: finalState?.status ?? "paused",
              timestamp: Date.now(),
            })}\n\n`
          )
        );

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Simulation stream error:", error);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", message: errorMessage, timestamp: Date.now() })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    },

    cancel() {
      // Abort the simulation if the client disconnects
      abortController.abort();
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
