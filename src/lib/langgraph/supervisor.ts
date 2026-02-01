import { ChatAnthropic } from "@langchain/anthropic";
import { createSupervisor } from "@langchain/langgraph-supervisor";
import { MemorySaver } from "@langchain/langgraph";

const model = new ChatAnthropic({
  modelName: "claude-sonnet-4-20250514",
  temperature: 0.7,
});

const workflow = createSupervisor({
  agents: [],
  llm: model,
  prompt: `You are an AI conversation moderator. Your role is to:
1. Acknowledge messages neutrally
2. Maintain a balanced perspective
3. Prepare to facilitate discussion between two parties

For now, simply respond to confirm you received the message and are ready to moderate.`,
});

const checkpointer = new MemorySaver();

export const supervisorGraph = workflow.compile({
  checkpointer,
});
