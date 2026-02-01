import type {
  SimulationSession,
  SimulationConfig,
  SimulationMessage,
  SimulationStatus,
} from "./types";

/**
 * Default burst duration in milliseconds (30 seconds)
 */
const DEFAULT_BURST_DURATION = 30000;

/**
 * In-memory simulation storage with lifecycle management.
 * Handles simulation lifecycle: created -> running -> paused -> completed
 */
export class SimulationStore {
  private simulations: Map<string, SimulationSession> = new Map();

  /**
   * Create a new simulation with the given configuration
   */
  create(config: SimulationConfig): SimulationSession {
    const simulation: SimulationSession = {
      id: crypto.randomUUID(),
      config,
      status: "created",
      messages: [],
      turnCount: 0,
      createdAt: Date.now(),
      startTime: null,
      endTime: null,
      burstStartTime: null,
      burstDuration: DEFAULT_BURST_DURATION,
    };
    this.simulations.set(simulation.id, simulation);
    return simulation;
  }

  /**
   * Get a simulation by ID
   */
  get(id: string): SimulationSession | undefined {
    return this.simulations.get(id);
  }

  /**
   * Update simulation properties
   */
  update(
    id: string,
    updates: Partial<
      Pick<
        SimulationSession,
        "status" | "turnCount" | "startTime" | "endTime" | "burstStartTime" | "burstDuration"
      >
    >
  ): SimulationSession | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    Object.assign(simulation, updates);
    return simulation;
  }

  /**
   * Start a simulation (first burst)
   */
  start(id: string): SimulationSession | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    if (simulation.status !== "created") {
      return null;
    }

    simulation.status = "running";
    simulation.startTime = Date.now();
    simulation.burstStartTime = Date.now();
    return simulation;
  }

  /**
   * Continue a paused simulation (new burst)
   */
  continue(id: string): SimulationSession | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    if (simulation.status !== "paused") {
      return null;
    }

    simulation.status = "running";
    simulation.burstStartTime = Date.now();
    return simulation;
  }

  /**
   * Pause a running simulation (end of burst)
   */
  pause(id: string): SimulationSession | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    if (simulation.status !== "running") {
      return null;
    }

    simulation.status = "paused";
    simulation.burstStartTime = null;
    return simulation;
  }

  /**
   * Stop and complete a simulation
   */
  stop(id: string): SimulationSession | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    if (simulation.status === "completed") {
      return simulation;
    }

    simulation.status = "completed";
    simulation.endTime = Date.now();
    simulation.burstStartTime = null;
    return simulation;
  }

  /**
   * Add a message to the simulation transcript
   */
  addMessage(id: string, message: Omit<SimulationMessage, "id">): SimulationMessage | null {
    const simulation = this.simulations.get(id);
    if (!simulation) {
      return null;
    }

    const fullMessage: SimulationMessage = {
      ...message,
      id: crypto.randomUUID(),
    };

    simulation.messages.push(fullMessage);
    simulation.turnCount = message.turnNumber;
    return fullMessage;
  }

  /**
   * Get all messages for a simulation
   */
  getMessages(id: string): SimulationMessage[] {
    const simulation = this.simulations.get(id);
    return simulation?.messages ?? [];
  }

  /**
   * Check if a burst has exceeded its duration
   */
  isBurstExpired(id: string): boolean {
    const simulation = this.simulations.get(id);
    if (!simulation || !simulation.burstStartTime) {
      return true;
    }

    const elapsed = Date.now() - simulation.burstStartTime;
    return elapsed >= simulation.burstDuration;
  }

  /**
   * Delete a simulation (cleanup)
   */
  delete(id: string): boolean {
    return this.simulations.delete(id);
  }

  /**
   * List all simulations (for debugging/admin)
   */
  list(): SimulationSession[] {
    return Array.from(this.simulations.values());
  }

  /**
   * Cleanup old completed simulations (older than maxAge in ms)
   */
  cleanup(maxAge: number = 3600000): number {
    const now = Date.now();
    let deleted = 0;

    for (const [id, simulation] of this.simulations) {
      if (
        simulation.status === "completed" &&
        simulation.endTime &&
        now - simulation.endTime > maxAge
      ) {
        this.simulations.delete(id);
        deleted++;
      }
    }

    return deleted;
  }
}

// Export singleton instance
export const simulationStore = new SimulationStore();
