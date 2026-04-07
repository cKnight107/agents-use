import type { UIMessageChunk } from "ai";

import type { NormalizedRunEvent } from "@agents-use/shared";

type AssistantUiBridgeState = {
  textPartId: string | null;
};

export function createAssistantUiBridgeState(): AssistantUiBridgeState {
  return {
    textPartId: null
  };
}

export function mapNormalizedRunEventToUiChunks(
  event: NormalizedRunEvent,
  state: AssistantUiBridgeState
): UIMessageChunk[] {
  switch (event.type) {
    case "message": {
      const textPartId = state.textPartId ?? createTextPartId();
      const chunks: UIMessageChunk[] = [];

      if (state.textPartId === null) {
        state.textPartId = textPartId;
        chunks.push({
          type: "text-start",
          id: textPartId
        });
      }

      chunks.push({
        type: "text-delta",
        id: textPartId,
        delta: event.delta ?? event.text
      });

      return chunks;
    }
    case "error":
      return [
        ...closeAssistantTextPart(state),
        {
          type: "error",
          errorText: event.message
        }
      ];
    case "done":
      return closeAssistantTextPart(state);
    case "artifact":
    case "status":
      return [];
  }
}

export function closeAssistantUiChunks(state: AssistantUiBridgeState) {
  return closeAssistantTextPart(state);
}

function closeAssistantTextPart(state: AssistantUiBridgeState): UIMessageChunk[] {
  if (state.textPartId === null) {
    return [];
  }

  const textPartId = state.textPartId;
  state.textPartId = null;

  return [
    {
      type: "text-end",
      id: textPartId
    }
  ];
}

function createTextPartId() {
  return `assistant-text-${Math.random().toString(36).slice(2, 10)}`;
}
