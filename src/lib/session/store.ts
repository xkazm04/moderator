import type { Session, SessionSlot, SessionPhase } from "./types";
import { generateModeratorIntroduction } from "../langgraph/moderatorAgent";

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
      muted: false,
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
      session.startedAt = Date.now();

      // Trigger async introduction generation (does not block return)
      void this.generateAndStoreIntroduction(sessionId, session.topics || []);
    }

    return { success: true, phase: session.phase };
  }

  /**
   * Generate moderator introduction and store it in the session.
   * Called asynchronously when session becomes active.
   * @private
   */
  private async generateAndStoreIntroduction(
    sessionId: string,
    topics: string[]
  ): Promise<void> {
    try {
      const introduction = await generateModeratorIntroduction(sessionId, topics);
      const session = this.sessions.get(sessionId);
      if (session) {
        session.introduction = introduction;
      }
    } catch (error) {
      console.error(`Failed to generate introduction for session ${sessionId}:`, error);
    }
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

  /**
   * Get the moderator introduction for a session.
   * Returns undefined if introduction not yet generated or session not found.
   */
  getIntroduction(sessionId: string): string | undefined {
    const session = this.sessions.get(sessionId);
    return session?.introduction;
  }

  /**
   * Set discussion topics for a session.
   * Topics are used when generating the moderator introduction.
   * @returns false if session not found
   */
  setTopics(sessionId: string, topics: string[]): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }
    session.topics = topics;
    return true;
  }

  /**
   * Set the mute state for a user in a session.
   * Used by the intervention system when the moderator mutes/unmutes a user.
   * @param sessionId - The session ID
   * @param userId - The user to mute/unmute
   * @param muted - Whether to mute (true) or unmute (false)
   * @param reason - Optional reason for muting (ignored when unmuting)
   * @returns true on success, false if session or user not found
   */
  setMuteState(
    sessionId: string,
    userId: string,
    muted: boolean,
    reason?: string
  ): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Find which slot the user is in
    let userSlot: SessionSlot | null = null;
    if (session.slots.left?.userId === userId) {
      userSlot = session.slots.left;
    } else if (session.slots.right?.userId === userId) {
      userSlot = session.slots.right;
    }

    if (!userSlot) {
      return false;
    }

    userSlot.muted = muted;
    if (muted) {
      userSlot.mutedAt = Date.now();
      userSlot.mutedReason = reason;
    } else {
      userSlot.mutedAt = undefined;
      userSlot.mutedReason = undefined;
    }

    return true;
  }

  /**
   * Check if a user is currently muted in a session.
   * @param sessionId - The session ID
   * @param userId - The user to check
   * @returns true if muted, false if not muted or user/session not found
   */
  isMuted(sessionId: string, userId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Find which slot the user is in
    if (session.slots.left?.userId === userId) {
      return session.slots.left.muted || false;
    } else if (session.slots.right?.userId === userId) {
      return session.slots.right.muted || false;
    }

    return false;
  }
}

// Export singleton instance
export const sessionStore = new SessionStore();
