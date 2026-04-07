import {
  createMastraStreamParser,
  normalizeMastraStreamFrame
} from "@agents-use/ai-sdk";
import {
  type NormalizedRunEvent,
  runtimeChatSessionSchema,
  runtimeChatSessionResponseSchema,
  type RuntimeChatSession
} from "@agents-use/shared";

export class AgentChatRuntimeError extends Error {
  readonly statusCode?: number;

  constructor(message: string, options: { statusCode?: number } = {}) {
    super(message);
    this.name = "AgentChatRuntimeError";

    if (options.statusCode !== undefined) {
      this.statusCode = options.statusCode;
    }
  }
}

type FetchResponse = {
  json(): Promise<unknown>;
  status?: number;
};

export type AgentChatFetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<FetchResponse>;

export type RuntimeThreadRecord = {
  id: string;
  title?: string;
  resourceId: string;
};

export type AgentGenerateArtifact = {
  kind: string;
  title: string;
};

export type AgentGenerateResult = {
  assistantText: string;
  artifacts: AgentGenerateArtifact[];
  raw: Record<string, unknown>;
};

export type AgentStreamResult = {
  assistantText: string;
  artifacts: AgentGenerateArtifact[];
  events: NormalizedRunEvent[];
};

export async function requestRuntimeChatSession(input: {
  agentId: string;
  endpoint?: string;
  fetcher?: AgentChatFetchLike;
}): Promise<RuntimeChatSession> {
  const endpoint = input.endpoint ?? "/api/runtime/chat-session";
  const fetcher = input.fetcher ?? fetch;

  let payload: unknown;
  let statusCode: number | undefined;

  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        agentId: input.agentId
      })
    });

    statusCode = response.status;
    payload = await response.json();
  } catch (error) {
    throw new AgentChatRuntimeError(
      error instanceof Error ? error.message : "创建 Runtime 会话失败。"
    );
  }

  const parsed = runtimeChatSessionResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AgentChatRuntimeError(
      "Runtime 会话响应格式无效。",
      toErrorOptions(statusCode)
    );
  }

  if (parsed.data.code !== 0) {
    throw new AgentChatRuntimeError(parsed.data.msg, toErrorOptions(statusCode));
  }

  return runtimeChatSessionSchema.parse(parsed.data.data);
}

export async function createRuntimeThread(input: {
  session: RuntimeChatSession;
  title?: string;
  fetcher?: typeof fetch;
}): Promise<RuntimeThreadRecord> {
  const fetcher = input.fetcher ?? fetch;
  const response = await fetcher(resolveRuntimeUrl(input.session, input.session.createThreadPath), {
    method: "POST",
    headers: buildRuntimeHeaders(input.session.accessToken),
    body: JSON.stringify({
      resourceId: input.session.resourceId,
      ...(input.title === undefined ? {} : { title: input.title })
    })
  });

  const payload = await readRuntimeJson(response, "创建线程失败。");

  if (!isPlainRecord(payload) || typeof payload.id !== "string") {
    throw new AgentChatRuntimeError("Runtime 线程响应格式无效。", {
      statusCode: response.status
    });
  }

  return {
    id: payload.id,
    ...(typeof payload.title === "string" ? { title: payload.title } : {}),
    resourceId:
      typeof payload.resourceId === "string"
        ? payload.resourceId
        : input.session.resourceId
  };
}

export async function streamRuntimeAgentResponse(input: {
  session: RuntimeChatSession;
  threadId: string;
  message: string;
  fetcher?: typeof fetch;
  onEvent?: (event: NormalizedRunEvent) => void | Promise<void>;
}): Promise<AgentStreamResult> {
  const fetcher = input.fetcher ?? fetch;
  const response = await fetcher(resolveRuntimeUrl(input.session, input.session.streamPath), {
    method: "POST",
    headers: buildRuntimeHeaders(input.session.accessToken),
    body: JSON.stringify({
      messages: [
        {
          role: "user",
          content: input.message
        }
      ],
      memory: {
        thread: input.threadId,
        resource: input.session.resourceId
      }
    })
  });

  if (!response.ok) {
    await readRuntimeJson(response, "请求 Runtime 流式回复失败。");
  }

  if (!response.body) {
    throw new AgentChatRuntimeError("Runtime 流响应不可读。", {
      statusCode: response.status
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createMastraStreamParser();
  const events: NormalizedRunEvent[] = [];
  const artifacts: AgentGenerateArtifact[] = [];
  let assistantText = "";
  let seenDone = false;

  async function emit(event: NormalizedRunEvent) {
    events.push(event);

    if (event.type === "message") {
      assistantText += event.delta ?? event.text;
    } else if (event.type === "artifact") {
      artifacts.push({
        kind: event.kind,
        title: event.title
      });
    } else if (event.type === "done") {
      seenDone = true;
    }

    if (input.onEvent) {
      await input.onEvent(event);
    }
  }

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      for (const frame of parser.push(decoder.decode(value, { stream: true }))) {
        for (const event of normalizeMastraStreamFrame(frame)) {
          await emit(event);
        }
      }
    }

    for (const frame of parser.flush()) {
      for (const event of normalizeMastraStreamFrame(frame)) {
        await emit(event);
      }
    }
  } catch (error) {
    throw new AgentChatRuntimeError(
      error instanceof Error ? error.message : "Runtime 流式读取失败。",
      {
        statusCode: response.status
      }
    );
  }

  if (!seenDone) {
    await emit({
      type: "done"
    });
  }

  return {
    assistantText,
    artifacts,
    events
  };
}

export async function generateRuntimeAgentResponse(input: {
  session: RuntimeChatSession;
  threadId: string;
  message: string;
  fetcher?: typeof fetch;
}): Promise<AgentGenerateResult> {
  const fetcher = input.fetcher ?? fetch;
  const response = await fetcher(resolveRuntimeUrl(input.session, input.session.generatePath), {
    method: "POST",
    headers: buildRuntimeHeaders(input.session.accessToken),
    body: JSON.stringify({
      messages: [
        {
          role: "user",
          content: input.message
        }
      ],
      memory: {
        thread: input.threadId,
        resource: input.session.resourceId
      }
    })
  });

  const payload = await readRuntimeJson(response, "请求 Runtime 生成回复失败。");

  if (!isPlainRecord(payload)) {
    throw new AgentChatRuntimeError("Runtime 生成响应格式无效。", {
      statusCode: response.status
    });
  }

  return {
    assistantText:
      extractAssistantText(payload) ??
      "Runtime 已返回响应，但当前版本还无法从该结构中提取文本内容。",
    artifacts: extractArtifacts(payload),
    raw: payload
  };
}

export function extractAssistantText(payload: Record<string, unknown>): string | null {
  const directText = [
    payload.text,
    payload.content,
    payload.message,
    isPlainRecord(payload.response) ? payload.response.text : undefined,
    isPlainRecord(payload.output) ? payload.output.text : undefined
  ].find((candidate): candidate is string => typeof candidate === "string" && candidate.trim() !== "");

  if (directText) {
    return directText.trim();
  }

  const assistantMessage = findAssistantTextFromMessages(payload.messages);
  if (assistantMessage) {
    return assistantMessage;
  }

  const nestedMessage = isPlainRecord(payload.response)
    ? findAssistantTextFromMessages(payload.response.messages)
    : null;

  return nestedMessage;
}

export function extractArtifacts(payload: Record<string, unknown>): AgentGenerateArtifact[] {
  const artifacts = isPlainRecord(payload.artifacts)
    ? Object.values(payload.artifacts)
    : Array.isArray(payload.artifacts)
      ? payload.artifacts
      : [];

  return artifacts.flatMap((artifact) => {
    if (!isPlainRecord(artifact)) {
      return [];
    }

    const kind = typeof artifact.kind === "string" ? artifact.kind : "unknown";
    const title =
      typeof artifact.title === "string" && artifact.title.trim() !== ""
        ? artifact.title
        : `Artifact (${kind})`;

    return [
      {
        kind,
        title
      }
    ];
  });
}

function resolveRuntimeUrl(session: RuntimeChatSession, path: string) {
  return `${session.runtimeBaseUrl}${path}`;
}

function buildRuntimeHeaders(accessToken: string) {
  return {
    accept: "application/json",
    authorization: `Bearer ${accessToken}`,
    "content-type": "application/json"
  };
}

function toErrorOptions(statusCode: number | undefined) {
  return statusCode === undefined ? {} : { statusCode };
}

async function readRuntimeJson(response: Response, fallbackMessage: string) {
  let payload: unknown;

  try {
    payload = await response.json();
  } catch (error) {
    throw new AgentChatRuntimeError(
      error instanceof Error ? error.message : fallbackMessage,
      {
        statusCode: response.status
      }
    );
  }

  if (!response.ok) {
    throw new AgentChatRuntimeError(readErrorMessage(payload) ?? fallbackMessage, {
      statusCode: response.status
    });
  }

  return payload;
}

function readErrorMessage(payload: unknown) {
  if (!isPlainRecord(payload)) {
    return null;
  }

  if (typeof payload.msg === "string") {
    return payload.msg;
  }

  if (typeof payload.error === "string") {
    return payload.error;
  }

  if (typeof payload.message === "string") {
    return payload.message;
  }

  return null;
}

function findAssistantTextFromMessages(value: unknown): string | null {
  if (!Array.isArray(value)) {
    return null;
  }

  for (let index = value.length - 1; index >= 0; index -= 1) {
    const candidate = value[index];

    if (!isPlainRecord(candidate)) {
      continue;
    }

    const role = candidate.role;
    if (role !== "assistant" && role !== "model") {
      continue;
    }

    const directContent = readMessageContent(candidate.content);
    if (directContent) {
      return directContent;
    }
  }

  return null;
}

function readMessageContent(content: unknown): string | null {
  if (typeof content === "string" && content.trim() !== "") {
    return content.trim();
  }

  if (!Array.isArray(content)) {
    return null;
  }

  const parts = content
    .flatMap((item) => {
      if (typeof item === "string") {
        return item;
      }

      if (!isPlainRecord(item)) {
        return [];
      }

      const text = item.text;
      return typeof text === "string" ? text : [];
    })
    .join("\n")
    .trim();

  return parts === "" ? null : parts;
}

function isPlainRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
