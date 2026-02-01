import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import type { BaseMessage } from "@langchain/core/messages";

export const ModeratorState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  sessionId: Annotation<string>(),
  phase: Annotation<"idle" | "prep" | "active" | "ended">(),
});

export type ModeratorStateType = typeof ModeratorState.State;
