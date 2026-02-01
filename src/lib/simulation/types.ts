/**
 * Simulation status lifecycle:
 * - created: Simulation configured, ready to start
 * - running: Simulation actively generating dialogue
 * - paused: Simulation paused between bursts, can continue or stop
 * - completed: Simulation finished, transcription available
 */
export type SimulationStatus = "created" | "running" | "paused" | "completed";

/**
 * Speaker configuration for simulation
 */
export interface SpeakerConfig {
  name: string;
  characteristics: string;
}

/**
 * Configuration for creating a simulation
 */
export interface SimulationConfig {
  topics: string[];
  speakerA: SpeakerConfig;
  speakerB: SpeakerConfig;
}

/**
 * A message in the simulation transcript
 */
export interface SimulationMessage {
  id: string;
  speaker: "A" | "B" | "moderator";
  speakerName: string;
  content: string;
  timestamp: number;
  turnNumber: number;
}

/**
 * A simulation session with configuration and message history
 */
export interface SimulationSession {
  id: string;
  config: SimulationConfig;
  status: SimulationStatus;
  messages: SimulationMessage[];
  turnCount: number;
  createdAt: number;
  startTime: number | null;
  endTime: number | null;
  burstStartTime: number | null;
  burstDuration: number; // default 30000ms
}

/**
 * SSE event types for simulation streaming
 */
export type SimulationEventType =
  | "connected"
  | "speaker_message"
  | "moderator_message"
  | "turn_complete"
  | "burst_complete"
  | "simulation_paused"
  | "simulation_completed"
  | "error";

/**
 * SSE event payload structures
 */
export interface SimulationEvent {
  type: SimulationEventType;
  timestamp: number;
}

export interface SpeakerMessageEvent extends SimulationEvent {
  type: "speaker_message";
  speaker: "A" | "B";
  speakerName: string;
  content: string;
  turnNumber: number;
}

export interface ModeratorMessageEvent extends SimulationEvent {
  type: "moderator_message";
  content: string;
  turnNumber: number;
}

export interface TurnCompleteEvent extends SimulationEvent {
  type: "turn_complete";
  turnNumber: number;
}

export interface BurstCompleteEvent extends SimulationEvent {
  type: "burst_complete";
  totalTurns: number;
  elapsedTime: number;
}

export interface SimulationErrorEvent extends SimulationEvent {
  type: "error";
  message: string;
}

/**
 * Transcription export metadata
 */
export interface TranscriptionMetadata {
  simulationId: string;
  topics: string[];
  speakerA: SpeakerConfig;
  speakerB: SpeakerConfig;
  startTime: string; // ISO date
  endTime: string; // ISO date
  totalTurns: number;
  totalDuration: number; // milliseconds
}

/**
 * Full transcription export structure
 */
export interface TranscriptionExport {
  metadata: TranscriptionMetadata;
  messages: Array<{
    id: string;
    speaker: "A" | "B" | "moderator";
    speakerName: string;
    content: string;
    timestamp: string; // ISO date
    turnNumber: number;
  }>;
}
