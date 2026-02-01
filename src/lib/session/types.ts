/**
 * Session phase lifecycle:
 * - waiting: Session created, waiting for users to join slots
 * - confirming: Both slots filled, waiting for presence confirmation
 * - active: Both users confirmed, messaging can begin
 * - ended: Session has concluded
 */
export type SessionPhase = "waiting" | "confirming" | "active" | "ended";

/**
 * A slot occupied by a user in a session
 */
export interface SessionSlot {
  userId: string;
  joinedAt: number;
  confirmed: boolean;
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
}
