import { simulationStore } from "@/lib/simulation/store";
import { generateJSONTranscription, generateMarkdownTranscription } from "@/lib/simulation/transcription";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const simulationId = searchParams.get("simulationId");
  const format = searchParams.get("format") ?? "json";

  if (!simulationId) {
    return Response.json(
      { error: "simulationId is required" },
      { status: 400 }
    );
  }

  if (format !== "json" && format !== "markdown") {
    return Response.json(
      { error: "format must be 'json' or 'markdown'" },
      { status: 400 }
    );
  }

  const simulation = simulationStore.get(simulationId);
  if (!simulation) {
    return Response.json({ error: "Simulation not found" }, { status: 404 });
  }

  if (simulation.messages.length === 0) {
    return Response.json(
      { error: "No messages to export" },
      { status: 400 }
    );
  }

  const timestamp = new Date().toISOString().split("T")[0];
  const filename = `simulation-${simulationId.slice(0, 8)}-${timestamp}`;

  if (format === "json") {
    const transcription = generateJSONTranscription(simulation);
    return new Response(JSON.stringify(transcription, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}.json"`,
      },
    });
  }

  // Markdown format
  const transcription = generateMarkdownTranscription(simulation);
  return new Response(transcription, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.md"`,
    },
  });
}
