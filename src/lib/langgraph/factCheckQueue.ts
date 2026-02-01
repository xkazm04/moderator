import { PendingFactCheck, VerificationResult } from "./factCheckTypes";

/**
 * Constants for fact-check queue management.
 */

/** 3 seconds = natural pause in text chat */
const PAUSE_THRESHOLD_MS = 3000;

/** 60 seconds max age for a pending fact-check */
const MAX_AGE_MS = 60000;

/** Expire if conversation moved on 5+ messages */
const MAX_MESSAGES_SINCE_CLAIM = 5;

/**
 * State for a session's fact-check queue.
 */
interface SessionFactCheckState {
  pendingFactChecks: PendingFactCheck[];
  lastMessageTimestamp: number;
  messagesSinceLastRelease: number;
}

/**
 * In-memory storage for fact-check state per session.
 */
const factCheckStates: Map<string, SessionFactCheckState> = new Map();

/**
 * Get or create state for a session.
 */
function getOrCreateState(sessionId: string): SessionFactCheckState {
  let state = factCheckStates.get(sessionId);
  if (!state) {
    state = {
      pendingFactChecks: [],
      lastMessageTimestamp: 0,
      messagesSinceLastRelease: 0,
    };
    factCheckStates.set(sessionId, state);
  }
  return state;
}

/**
 * Update the last message timestamp for a session.
 * Call this when a new message is received to track timing for pause detection.
 *
 * @param sessionId - The session identifier
 */
export function updateLastMessageTime(sessionId: string): void {
  const state = getOrCreateState(sessionId);
  state.lastMessageTimestamp = Date.now();
  state.messagesSinceLastRelease++;
}

/**
 * Add a pending fact-check to the session queue.
 * Fact-checks are stored and released during detected conversation pauses.
 *
 * @param sessionId - The session identifier
 * @param claim - The original claim text
 * @param result - The verification result
 * @param claimTimestamp - When the original claim was made
 */
export function addPendingFactCheck(
  sessionId: string,
  claim: string,
  result: VerificationResult,
  claimTimestamp: number
): void {
  const state = getOrCreateState(sessionId);
  state.pendingFactChecks.push({
    claim,
    result,
    claimMessageTimestamp: claimTimestamp,
    queuedAt: Date.now(),
  });
}

/**
 * Remove expired fact-checks from the session queue.
 * Fact-checks expire if:
 * - They are older than MAX_AGE_MS (60 seconds)
 * - More than MAX_MESSAGES_SINCE_CLAIM (5) messages have passed
 *
 * @param sessionId - The session identifier
 */
export function cleanupExpiredFactChecks(sessionId: string): void {
  const state = factCheckStates.get(sessionId);
  if (!state) return;

  const now = Date.now();
  state.pendingFactChecks = state.pendingFactChecks.filter((fc) => {
    // Expire if too old
    if (now - fc.queuedAt > MAX_AGE_MS) {
      return false;
    }
    // Expire if conversation has moved on
    if (state.messagesSinceLastRelease > MAX_MESSAGES_SINCE_CLAIM) {
      return false;
    }
    return true;
  });
}

/**
 * Check for a conversation pause and release pending fact-checks if detected.
 * A pause is detected when PAUSE_THRESHOLD_MS has passed since the last message.
 *
 * @param sessionId - The session identifier
 * @returns Array of pending fact-checks to release (empty if no pause)
 */
export function releasePendingFactChecks(sessionId: string): PendingFactCheck[] {
  // First clean up any expired fact-checks
  cleanupExpiredFactChecks(sessionId);

  const state = factCheckStates.get(sessionId);
  if (!state) return [];

  const timeSinceLastMessage = Date.now() - state.lastMessageTimestamp;

  // No pause detected - keep fact-checks pending
  if (timeSinceLastMessage < PAUSE_THRESHOLD_MS) {
    return [];
  }

  // Natural pause detected - release all pending fact-checks
  const toRelease = [...state.pendingFactChecks];
  state.pendingFactChecks = [];
  state.messagesSinceLastRelease = 0;

  return toRelease;
}
