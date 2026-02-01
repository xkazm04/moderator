import type { ResearchResult } from "../research/types";

/**
 * Session phase lifecycle:
 * - waiting: Session created, waiting for users to join slots
 * - confirming: Both slots filled, waiting for presence confirmation
 * - prep: Both confirmed, research running
 * - active: Both users confirmed, messaging can begin
 * - ended: Session has concluded
 */
export type SessionPhase = "waiting" | "confirming" | "prep" | "active" | "ended";

/**
 * A slot occupied by a user in a session.
 *
 * Mute fields (muted, mutedAt, mutedReason) are used by the intervention system
 * to track when a user has been muted by the moderator. A muted user's messages
 * are blocked from being broadcast to other participants.
 */
export interface SessionSlot {
  userId: string;
  joinedAt: number;
  confirmed: boolean;
  /** Whether this user is currently muted by the moderator */
  muted: boolean;
  /** Timestamp when the user was muted (undefined if not muted) */
  mutedAt?: number;
  /** Reason for muting (e.g., "Repeated violations after warnings") */
  mutedReason?: string;
}

/**
 * A moderated conversation session between two users
 */
export interface Session {
  id: string;
  createdAt: number;
  phase: SessionPhase;
  slots: {
    left: SessionSlot | null;
    right: SessionSlot | null;
  };
  /** Discussion topics for this session */
  topics?: string[];
  /** Generated moderator introduction text */
  introduction?: string;
  /** Timestamp when session became active */
  startedAt?: number;
  /** Research results from topic research during prep phase */
  researchResults?: ResearchResult[];
  /** Status of topic research */
  researchStatus?: "pending" | "running" | "complete" | "failed" | "skipped";
}
