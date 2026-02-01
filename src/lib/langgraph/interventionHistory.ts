/**
 * Track interventions per user for graduated escalation.
 * Warning threshold: 2 warnings before mute is allowed.
 */

export interface UserInterventionState {
  warnings: number;
  lastWarningAt?: number;
  currentlyMuted: boolean;
}

export interface InterventionHistory {
  sessionId: string;
  warningsIssued: number;
  interventionCount: number;
  muteCount: number;
  byUser: Map<string, UserInterventionState>;
}

// In-memory storage keyed by sessionId
const historyStore: Map<string, InterventionHistory> = new Map();

/**
 * Get or create intervention history for a session.
 */
export function getInterventionHistory(sessionId: string): InterventionHistory {
  let history = historyStore.get(sessionId);
  if (!history) {
    history = {
      sessionId,
      warningsIssued: 0,
      interventionCount: 0,
      muteCount: 0,
      byUser: new Map(),
    };
    historyStore.set(sessionId, history);
  }
  return history;
}

/**
 * Record a warning issued to a user.
 */
export function recordWarning(sessionId: string, userId: string): void {
  const history = getInterventionHistory(sessionId);
  history.warningsIssued++;

  let userState = history.byUser.get(userId);
  if (!userState) {
    userState = { warnings: 0, currentlyMuted: false };
    history.byUser.set(userId, userState);
  }
  userState.warnings++;
  userState.lastWarningAt = Date.now();
}

/**
 * Record that a user was muted.
 */
export function recordMute(sessionId: string, userId: string): void {
  const history = getInterventionHistory(sessionId);
  history.muteCount++;

  let userState = history.byUser.get(userId);
  if (!userState) {
    userState = { warnings: 0, currentlyMuted: false };
    history.byUser.set(userId, userState);
  }
  userState.currentlyMuted = true;
}

/**
 * Record that a user was unmuted.
 */
export function recordUnmute(sessionId: string, userId: string): void {
  const history = getInterventionHistory(sessionId);
  const userState = history.byUser.get(userId);
  if (userState) {
    userState.currentlyMuted = false;
  }
}

/**
 * Get warning count for a specific user.
 */
export function getUserWarnings(sessionId: string, userId: string): number {
  const history = getInterventionHistory(sessionId);
  return history.byUser.get(userId)?.warnings || 0;
}

/**
 * Clear history for a session (when session ends).
 */
export function clearHistory(sessionId: string): void {
  historyStore.delete(sessionId);
}
