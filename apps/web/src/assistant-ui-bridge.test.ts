import assert from "node:assert/strict";
import test from "node:test";

import {
  closeAssistantUiChunks,
  createAssistantUiBridgeState,
  mapNormalizedRunEventToUiChunks
} from "./assistant-ui-bridge";

test("Assistant UI bridge 会为首个消息增量补 text-start", () => {
  const state = createAssistantUiBridgeState();
  const chunks = mapNormalizedRunEventToUiChunks(
    {
      type: "message",
      role: "assistant",
      text: "上海今天多云",
      delta: "上海今天多云"
    },
    state
  );

  assert.equal(chunks[0]?.type, "text-start");
  assert.equal(chunks[1]?.type, "text-delta");
});

test("Assistant UI bridge 会在 done 时关闭文本块", () => {
  const state = createAssistantUiBridgeState();
  mapNormalizedRunEventToUiChunks(
    {
      type: "message",
      role: "assistant",
      text: "hello",
      delta: "hello"
    },
    state
  );

  const chunks = mapNormalizedRunEventToUiChunks(
    {
      type: "done"
    },
    state
  );
  const textEndChunk = chunks[0];

  assert.equal(textEndChunk?.type, "text-end");
  assert.deepEqual(chunks, textEndChunk === undefined ? [] : [textEndChunk]);
});

test("Assistant UI bridge 会在 error 前先关闭文本块", () => {
  const state = createAssistantUiBridgeState();
  mapNormalizedRunEventToUiChunks(
    {
      type: "message",
      role: "assistant",
      text: "hello",
      delta: "hello"
    },
    state
  );

  const chunks = mapNormalizedRunEventToUiChunks(
    {
      type: "error",
      code: "RUNTIME_UNKNOWN_ERROR",
      message: "Runtime 失败"
    },
    state
  );

  assert.equal(chunks[0]?.type, "text-end");
  assert.deepEqual(chunks[1], {
    type: "error",
    errorText: "Runtime 失败"
  });
  assert.deepEqual(closeAssistantUiChunks(state), []);
});
