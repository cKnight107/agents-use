import type { NormalizedRunEvent, RunStatus } from "@agents-use/shared";

export type MastraStreamFrame = {
  event?: string;
  data: unknown;
};

export function createMastraStreamParser() {
  let buffer = "";
  let currentEvent: string | undefined;
  let currentDataLines: string[] = [];

  return {
    push(chunk: string) {
      buffer += chunk.replace(/\r\n/gu, "\n");
      const frames: MastraStreamFrame[] = [];
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line === "") {
          flushSseFrame(frames);
          continue;
        }

        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim() || undefined;
          continue;
        }

        if (line.startsWith("data:")) {
          currentDataLines.push(line.slice(5).trimStart());
          continue;
        }

        flushSseFrame(frames);
        frames.push({
          data: parseFrameData(line)
        });
      }

      return frames;
    },
    flush() {
      const frames: MastraStreamFrame[] = [];
      flushSseFrame(frames);

      const trailing = buffer.trim();
      buffer = "";

      if (trailing !== "") {
        frames.push({
          data: parseFrameData(trailing)
        });
      }

      return frames;
    }
  };

  function flushSseFrame(target: MastraStreamFrame[]) {
    if (currentEvent === undefined && currentDataLines.length === 0) {
      return;
    }

    target.push({
      ...(currentEvent === undefined ? {} : { event: currentEvent }),
      data: parseFrameData(currentDataLines.join("\n"))
    });
    currentEvent = undefined;
    currentDataLines = [];
  }
}

export function normalizeMastraStreamFrame(
  frame: MastraStreamFrame
): NormalizedRunEvent[] {
  return normalizeMastraStreamPayload(frame.data, frame.event);
}

export function normalizeMastraStreamPayload(
  payload: unknown,
  eventName?: string
): NormalizedRunEvent[] {
  if (typeof payload === "string") {
    const trimmed = payload.trim();

    if (trimmed === "" || trimmed === "[DONE]") {
      return trimmed === "[DONE]" ? [{ type: "done" }] : [];
    }

    return [
      {
        type: "message",
        role: "assistant",
        text: trimmed,
        delta: trimmed
      }
    ];
  }

  if (!isPlainRecord(payload)) {
    return [
      {
        type: "status",
        status: "running",
        message: "收到未识别的 Runtime 流事件。"
      }
    ];
  }

  const runtimeType = readFirstString(payload.type, eventName, payload.event);
  const textDelta = readTextDelta(payload);
  const artifact = readArtifactEvent(payload);
  const error = readErrorEvent(payload);
  const status = readStatusEvent(payload, runtimeType);

  if (error) {
    return [error];
  }

  if (artifact) {
    return [artifact];
  }

  if (runtimeType && isDoneType(runtimeType)) {
    return [{ type: "done" }];
  }

  if (status) {
    return [status];
  }

  if (textDelta) {
    return [
      {
        type: "message",
        role: "assistant",
        text: textDelta,
        delta: textDelta
      }
    ];
  }

  return [
    {
      type: "status",
      status: "running",
      message:
        runtimeType === undefined
          ? "收到未识别的 Runtime 流事件。"
          : `收到未识别事件类型 ${runtimeType}。`
    }
  ];
}

function parseFrameData(value: string): unknown {
  const trimmed = value.trim();

  if (trimmed === "") {
    return "";
  }

  if (trimmed === "[DONE]") {
    return "[DONE]";
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function readTextDelta(payload: Record<string, unknown>) {
  return readFirstString(
    payload.delta,
    payload.textDelta,
    payload.text,
    payload.message,
    payload.content,
    isPlainRecord(payload.response) ? payload.response.text : undefined,
    isPlainRecord(payload.output) ? payload.output.text : undefined
  );
}

function readArtifactEvent(
  payload: Record<string, unknown>
): NormalizedRunEvent | null {
  const candidate = isPlainRecord(payload.artifact) ? payload.artifact : payload;
  const kind = readFirstString(candidate.kind, payload.kind);
  const title = readFirstString(candidate.title, payload.title);

  if (!kind || !title) {
    return null;
  }

  return {
    type: "artifact",
    kind,
    title,
    payload: isPlainRecord(candidate.payload)
      ? candidate.payload
      : sanitizePayload(candidate)
  };
}

function readErrorEvent(
  payload: Record<string, unknown>
): NormalizedRunEvent | null {
  const directCode = readFirstString(payload.code, payload.errorCode);
  const directMessage = readFirstString(
    payload.message,
    payload.error,
    isPlainRecord(payload.error) ? payload.error.message : undefined
  );

  if (!directMessage && readFirstString(payload.type, payload.event) !== "error") {
    return null;
  }

  return {
    type: "error",
    code: directCode ?? "RUNTIME_UNKNOWN_ERROR",
    message: directMessage ?? "Runtime 流返回错误。"
  };
}

function readStatusEvent(
  payload: Record<string, unknown>,
  runtimeType?: string
): NormalizedRunEvent | null {
  const explicitStatus = readRunStatus(payload.status);

  if (explicitStatus) {
    return {
      type: "status",
      status: explicitStatus,
      ...(readFirstString(payload.message, payload.summary) === undefined
        ? {}
        : {
            message: readFirstString(payload.message, payload.summary)
          })
    };
  }

  const statusByType = mapRuntimeTypeToStatus(runtimeType);
  if (!statusByType) {
    return null;
  }

  return {
    type: "status",
    status: statusByType,
    ...(runtimeType === undefined
      ? {}
      : {
          message: readFirstString(payload.message, payload.summary) ?? runtimeType
        })
  };
}

function mapRuntimeTypeToStatus(value: string | undefined): RunStatus | null {
  switch (value) {
    case "start":
    case "agent-start":
    case "start-step":
    case "status":
    case "step-start":
      return "running";
    case "waiting-input":
    case "tool-call":
      return "waiting_input";
    case "cancelled":
      return "cancelled";
    case "failed":
      return "failed";
    case "completed":
      return "completed";
    default:
      return null;
  }
}

function isDoneType(value: string) {
  return value === "done" || value === "finish" || value === "finish-step";
}

function readRunStatus(value: unknown): RunStatus | null {
  switch (value) {
    case "pending":
    case "running":
    case "waiting_input":
    case "completed":
    case "failed":
    case "cancelled":
      return value;
    default:
      return null;
  }
}

function readFirstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }

  return undefined;
}

function sanitizePayload(value: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};

  for (const [key, entry] of Object.entries(value)) {
    if (isJsonValue(entry)) {
      payload[key] = entry;
    } else if (entry === undefined) {
      continue;
    } else {
      payload[key] = String(entry);
    }
  }

  return payload;
}

function isJsonValue(
  value: unknown
): value is boolean | null | number | string | Record<string, unknown> | unknown[] {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "string"
  ) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.every((item) => isJsonValue(item));
  }

  if (!isPlainRecord(value)) {
    return false;
  }

  return Object.values(value).every((item) => isJsonValue(item));
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
