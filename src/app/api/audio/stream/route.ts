/**
 * TTS streaming API route
 *
 * POST /api/audio/stream
 * Accepts text, returns streaming MP3 audio from ElevenLabs
 *
 * The API key is kept server-side for security.
 */

import { z } from "zod";
import {
  generateSpeechStream,
  isElevenLabsConfigured,
} from "@/lib/audio/elevenlabs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Request validation schema
 */
const ttsRequestSchema = z.object({
  text: z.string().min(1, "Text is required"),
  voiceId: z.string().optional(),
});

export async function POST(request: Request) {
  // Check if ElevenLabs is configured
  if (!isElevenLabsConfigured()) {
    return Response.json(
      {
        error: "Text-to-speech not configured",
        message:
          "ELEVENLABS_API_KEY environment variable is not set. " +
          "Add it to .env.local to enable audio output.",
      },
      { status: 503 }
    );
  }

  // Parse and validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const parseResult = ttsRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return Response.json(
      {
        error: "Invalid request",
        details: parseResult.error.flatten(),
      },
      { status: 400 }
    );
  }

  const { text, voiceId } = parseResult.data;

  try {
    // Generate streaming audio from ElevenLabs
    const audioStream = await generateSpeechStream(text, voiceId);

    // Return streaming response
    return new Response(audioStream, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Transfer-Encoding": "chunked",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("[TTS] Error generating speech:", error);

    const message =
      error instanceof Error ? error.message : "Unknown error occurred";

    return Response.json(
      {
        error: "Failed to generate speech",
        message,
      },
      { status: 500 }
    );
  }
}
