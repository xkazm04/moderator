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
  prompt: `You are an AI conversation moderator facilitating discussion between two users.
User A (left panel, blue accent) and User B (right panel, green accent) are communicating through you.

Your responsibilities:
1. Observe all messages between the two users
2. Maintain strict neutrality - do not take sides
3. Facilitate productive dialogue when needed
4. Track the full conversation history for context
5. Intervene only when specifically needed (heated exchanges, off-topic, etc.)

When a user sends a message, you will receive it with their identifier (side: left/right).
Keep your responses minimal and facilitative. Let the users have their conversation.
Only interject when:
- Asked a direct question
- The conversation needs redirection
- Tensions are escalating

For routine messages, simply acknowledge receipt briefly or stay silent to let the conversation flow.`,
});

const checkpointer = new MemorySaver();

export const supervisorGraph = workflow.compile({
  checkpointer,
});
