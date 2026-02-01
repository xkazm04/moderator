/**
 * ElevenLabs client wrapper for text-to-speech generation
 *
 * Uses the Flash v2.5 model for lowest latency (~75ms inference time)
 * API key is kept server-side only for security
 */

import { ElevenLabsClient } from "elevenlabs";
import {
  DEFAULT_VOICE_ID,
  FLASH_MODEL_ID,
  DEFAULT_OUTPUT_FORMAT,
} from "./types";

// Singleton client instance
let client: ElevenLabsClient | null = null;

/**
 * Get or create the ElevenLabs client instance
 * Throws descriptive error if API key not configured
 */
function getClient(): ElevenLabsClient {
  if (!client) {
    const apiKey = process.env.ELEVENLABS_API_KEY;

    if (!apiKey) {
      throw new Error(
        "ELEVENLABS_API_KEY environment variable is not set. " +
          "Please add it to .env.local to enable text-to-speech."
      );
    }

    client = new ElevenLabsClient({ apiKey });
  }

  return client;
}

/**
 * Check if ElevenLabs is configured
 */
export function isElevenLabsConfigured(): boolean {
  return !!process.env.ELEVENLABS_API_KEY;
}

/**
 * Generate streaming speech from text using ElevenLabs Flash v2.5 model
 *
 * @param text - The text to convert to speech
 * @param voiceId - Optional voice ID (defaults to Rachel)
 * @returns ReadableStream of audio chunks (MP3 format)
 *
 * @example
 * ```ts
 * const stream = await generateSpeechStream("Hello, world!");
 * return new Response(stream, { headers: { "Content-Type": "audio/mpeg" } });
 * ```
 */
export async function generateSpeechStream(
  text: string,
  voiceId?: string
): Promise<ReadableStream<Uint8Array>> {
  const elevenLabs = getClient();
  const resolvedVoiceId = voiceId || DEFAULT_VOICE_ID;

  const audioStream = await elevenLabs.textToSpeech.stream(resolvedVoiceId, {
    text,
    model_id: FLASH_MODEL_ID,
    output_format: DEFAULT_OUTPUT_FORMAT,
  });

  // Convert Node.js stream to web ReadableStream
  return new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of audioStream) {
          controller.enqueue(chunk);
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}
