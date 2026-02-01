/**
 * Audio-related TypeScript types for ElevenLabs TTS integration
 */

/**
 * Request payload for text-to-speech generation
 */
export interface TTSRequest {
  /** The text to convert to speech */
  text: string;
  /** Optional voice ID (defaults to configured voice) */
  voiceId?: string;
}

/**
 * Configuration for TTS generation
 */
export interface TTSConfig {
  /** Model ID to use for generation */
  modelId: string;
  /** Output audio format */
  outputFormat: string;
  /** Optional voice settings */
  voiceSettings?: {
    stability?: number;
    similarityBoost?: number;
  };
}

/**
 * Default voice ID - Rachel voice from ElevenLabs
 * Can be overridden via ELEVENLABS_VOICE_ID env var
 */
export const DEFAULT_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";

/**
 * Model ID for lowest latency TTS (~75ms)
 */
export const FLASH_MODEL_ID = "eleven_flash_v2_5";

/**
 * Output format: MP3 at 44.1kHz, 64kbps - good balance of quality and latency
 */
export const DEFAULT_OUTPUT_FORMAT = "mp3_44100_64";
