import type { Session, SessionSlot, SessionPhase } from "./types";

/**
 * In-memory session storage with slot management.
 * Handles session lifecycle: waiting -> confirming -> active -> ended
 */
export class SessionStore {
  private sessions: Map<string, Session> = new Map();

  /**
   * Create a new session with a unique ID
   */
  create(): Session {
    const session: Session = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      phase: "waiting",
      slots: {
        left: null,
        right: null,
      },
    };
    this.sessions.set(session.id, session);
    return session;
  }

  /**
   * Get a session by ID
   */
  get(id: string): Session | undefined {
    return this.sessions.get(id);
  }

  /**
   * Join a slot in a session.
   * Uses atomic check-and-set to prevent race conditions.
   * @returns boolean indicating success (false if slot already taken)
   */
  joinSlot(
    sessionId: string,
    slot: "left" | "right",
    userId: string
  ): { success: boolean; phase: SessionPhase } | null {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    // Atomic check-and-set: only allow join if slot is null
    if (session.slots[slot] !== null) {
      return { success: false, phase: session.phase };
    }

    // Create the slot
    const newSlot: SessionSlot = {
      userId,
      joinedAt: Date.now(),
      confirmed: false,
    };

    session.slots[slot] = newSlot;

    // Check for phase transition: waiting -> confirming when both slots filled
    if (
      session.phase === "waiting" &&
      session.slots.left !== null &&
      session.slots.right !== null
    ) {
      session.phase = "confirming";
    }

    return { success: true, phase: session.phase };
  }

  /**
   * Confirm presence for a user in a session.
   * @returns boolean indicating success (false if user not in session)
   */
  confirmPresence(
    sessionId: string,
    userId: string
  ): { success: boolean; phase: SessionPhase } | null {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    // Find which slot the user is in
    let userSlot: SessionSlot | null = null;
    if (session.slots.left?.userId === userId) {
      userSlot = session.slots.left;
    } else if (session.slots.right?.userId === userId) {
      userSlot = session.slots.right;
    }

    if (!userSlot) {
      return { success: false, phase: session.phase };
    }

    // Already confirmed
    if (userSlot.confirmed) {
      return { success: true, phase: session.phase };
    }

    userSlot.confirmed = true;

    // Check for phase transition: confirming -> active when both confirmed
    if (
      session.phase === "confirming" &&
      session.slots.left?.confirmed === true &&
      session.slots.right?.confirmed === true
    ) {
      session.phase = "active";
    }

    return { success: true, phase: session.phase };
  }

  /**
   * End a session
   */
  end(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }
    session.phase = "ended";
    return true;
  }

  /**
   * Delete a session (cleanup)
   */
  delete(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }
}

// Export singleton instance
export const sessionStore = new SessionStore();
