import assert from "node:assert/strict";
import test from "node:test";

import {
  createMastraStreamParser,
  normalizeMastraStreamFrame,
  normalizeMastraStreamPayload
} from "./mastra-stream";

test("Mastra 流解析器可以读取 SSE 帧", () => {
  const parser = createMastraStreamParser();
  const frames = parser.push(
    'event: text-delta\ndata: {"type":"text-delta","text":"上海"}\n\nevent: done\ndata: [DONE]\n\n'
  );

  assert.deepEqual(frames, [
    {
      event: "text-delta",
      data: {
        type: "text-delta",
        text: "上海"
      }
    },
    {
      event: "done",
      data: "[DONE]"
    }
  ]);
});

test("Mastra 流解析器可以读取 NDJSON 帧", () => {
  const parser = createMastraStreamParser();
  const frames = parser.push('{"type":"status","status":"running"}\n{"type":"done"}\n');

  assert.deepEqual(frames, [
    {
      data: {
        type: "status",
        status: "running"
      }
    },
    {
      data: {
        type: "done"
      }
    }
  ]);
});

test("Mastra 流归一化可以把文本增量转换成标准消息事件", () => {
  const events = normalizeMastraStreamFrame({
    event: "text-delta",
    data: {
      type: "text-delta",
      text: "今天多云"
    }
  });

  assert.deepEqual(events, [
    {
      type: "message",
      role: "assistant",
      text: "今天多云",
      delta: "今天多云"
    }
  ]);
});

test("Mastra 流归一化会为未知负载提供安全兜底", () => {
  const events = normalizeMastraStreamPayload({
    type: "custom-step",
    foo: "bar"
  });

  assert.deepEqual(events, [
    {
      type: "status",
      status: "running",
      message: "收到未识别事件类型 custom-step。"
    }
  ]);
});
