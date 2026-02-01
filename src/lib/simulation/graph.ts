import { HumanMessage, AIMessage, BaseMessage } from "@langchain/core/messages";
import { createSpeakerAgent, createSimulationModerator } from "./speakerAgent";
import { simulationStore } from "./store";
import type { SimulationConfig, SimulationMessage, SpeakerMessageEvent, ModeratorMessageEvent } from "./types";

/**
 * Delay utility for natural pacing
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Random delay between min and max milliseconds
 */
function randomDelay(min: number, max: number): Promise<void> {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return delay(ms);
}

/**
 * Simulation orchestrator that manages the dialogue flow
 */
export interface SimulationOrchestrator {
  /**
   * Run a simulation burst (30 seconds of dialogue)
   * Yields SSE events for each message
   */
  runBurst(
    simulationId: string,
    onMessage: (event: SpeakerMessageEvent | ModeratorMessageEvent) => void,
    signal?: AbortSignal
  ): Promise<void>;
}

/**
 * Create a simulation orchestrator for a given configuration
 */
export function createSimulationOrchestrator(config: SimulationConfig): SimulationOrchestrator {
  const speakerA = createSpeakerAgent(config.speakerA, "A", config.topics);
  const speakerB = createSpeakerAgent(config.speakerB, "B", config.topics);
  const moderator = createSimulationModerator(config.topics);

  return {
    async runBurst(simulationId, onMessage, signal) {
      const simulation = simulationStore.get(simulationId);
      if (!simulation || simulation.status !== "running") {
        throw new Error("Simulation not running");
      }

      const startTime = Date.now();
      const duration = simulation.burstDuration;
      let turnCount = simulation.turnCount;
      let currentSpeaker: "A" | "B" = turnCount % 2 === 0 ? "A" : "B";

      // Build message history from existing messages
      const messageHistory: BaseMessage[] = simulation.messages.map((msg) => {
        if (msg.speaker === "moderator") {
          return new AIMessage({
            content: `[MODERATOR]: ${msg.content}`,
          });
        } else {
          return new HumanMessage({
            content: `[Speaker ${msg.speaker}]: ${msg.content}`,
          });
        }
      });

      // If this is the very first turn, have Speaker A give an opening
      if (turnCount === 0) {
        const opening = await speakerA.generateOpening();
        turnCount++;

        const timestamp = Date.now();
        const message: Omit<SimulationMessage, "id"> = {
          speaker: "A",
          speakerName: config.speakerA.name,
          content: opening,
          timestamp,
          turnNumber: turnCount,
        };

        simulationStore.addMessage(simulationId, message);
        messageHistory.push(new HumanMessage({ content: `[Speaker A]: ${opening}` }));

        onMessage({
          type: "speaker_message",
          speaker: "A",
          speakerName: config.speakerA.name,
          content: opening,
          turnNumber: turnCount,
          timestamp,
        });

        currentSpeaker = "B";
        await randomDelay(2000, 4000);
      }

      // Main dialogue loop
      while (Date.now() - startTime < duration) {
        if (signal?.aborted) break;

        // Check if simulation was stopped
        const currentState = simulationStore.get(simulationId);
        if (!currentState || currentState.status !== "running") {
          break;
        }

        // Current speaker generates response
        const speaker = currentSpeaker === "A" ? speakerA : speakerB;
        const speakerConfig = currentSpeaker === "A" ? config.speakerA : config.speakerB;

        try {
          const response = await speaker.invoke(messageHistory);
          turnCount++;

          const timestamp = Date.now();
          const message: Omit<SimulationMessage, "id"> = {
            speaker: currentSpeaker,
            speakerName: speakerConfig.name,
            content: response,
            timestamp,
            turnNumber: turnCount,
          };

          simulationStore.addMessage(simulationId, message);
          messageHistory.push(new HumanMessage({ content: `[Speaker ${currentSpeaker}]: ${response}` }));

          onMessage({
            type: "speaker_message",
            speaker: currentSpeaker,
            speakerName: speakerConfig.name,
            content: response,
            turnNumber: turnCount,
            timestamp,
          });

          // Natural pause
          await randomDelay(1500, 3000);

          // Moderator evaluation (selective intervention)
          const modResponse = await moderator.evaluate(messageHistory, turnCount);

          if (modResponse) {
            turnCount++;
            const modTimestamp = Date.now();
            const modMessage: Omit<SimulationMessage, "id"> = {
              speaker: "moderator",
              speakerName: "Moderator",
              content: modResponse,
              timestamp: modTimestamp,
              turnNumber: turnCount,
            };

            simulationStore.addMessage(simulationId, modMessage);
            messageHistory.push(new AIMessage({ content: `[MODERATOR]: ${modResponse}` }));

            onMessage({
              type: "moderator_message",
              content: modResponse,
              turnNumber: turnCount,
              timestamp: modTimestamp,
            });

            // Short pause after moderator
            await randomDelay(1000, 2000);
          }

          // Switch to other speaker
          currentSpeaker = currentSpeaker === "A" ? "B" : "A";

        } catch (error) {
          console.error(`Error in simulation turn ${turnCount}:`, error);
          // Brief pause before retry/continue
          await delay(1000);
        }
      }

      // Pause the simulation at the end of the burst
      simulationStore.pause(simulationId);
    },
  };
}
