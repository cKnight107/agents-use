"use client";

import { startTransition, useState, type Dispatch, type SetStateAction } from "react";

import type { AgentEntry, NormalizedRunEvent, RunStatus } from "@agents-use/shared";

import {
  AgentChatRuntimeError,
  createRuntimeThread,
  requestRuntimeChatSession,
  streamRuntimeAgentResponse
} from "./agent-chat-runtime";

type ChatMessage = {
  id: string;
  role: "assistant" | "system" | "user";
  text: string;
  meta?: string;
};

type ChatEvent = {
  id: string;
  type: "artifact" | "done" | "error" | "message" | "status";
  title: string;
  summary: string;
  tone: "amber" | "rose" | "teal";
};

export function AgentChatWorkspace({ entry }: { entry: AgentEntry }) {
  const [composer, setComposer] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: createLocalId("welcome"),
      role: "assistant",
      meta: "runtime welcome",
      text:
        entry.detailConfig.welcomeMessage ??
        "你好，我已经准备好连接 Mastra Runtime。你可以直接开始提问。"
    }
  ]);
  const [events, setEvents] = useState<ChatEvent[]>([
    {
      id: createLocalId("status"),
      type: "status",
      title: "等待发起会话",
      summary: "首次提问时会自动申请 Runtime JWT 并创建 memory thread。",
      tone: "teal"
    }
  ]);
  const [runtimeSession, setRuntimeSession] = useState<Awaited<
    ReturnType<typeof requestRuntimeChatSession>
  > | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function ensureRuntimeSession() {
    if (runtimeSession !== null) {
      return runtimeSession;
    }

    const session = await requestRuntimeChatSession({
      agentId: entry.targetId
    });

    startTransition(() => {
      setRuntimeSession(session);
      appendEvent(setEvents, {
        type: "status",
        title: "Runtime 会话已创建",
        summary: `已为资源 ${session.resourceId} 签发短生命周期 JWT。`,
        tone: "teal"
      });
    });

    return session;
  }

  async function ensureThreadFromSession(
    session: NonNullable<typeof runtimeSession>
  ) {
    if (threadId !== null) {
      return threadId;
    }

    const thread = await createRuntimeThread({
      session,
      title: `${entry.name} 会话`
    });

    startTransition(() => {
      setThreadId(thread.id);
      appendEvent(setEvents, {
        type: "status",
        title: "Memory Thread 已建立",
        summary: `后续消息会持续写入 thread ${thread.id.slice(0, 8)}。`,
        tone: "teal"
      });
    });

    return thread.id;
  }

  async function handleSend(text: string) {
    const message = text.trim();

    if (message === "" || isSending) {
      return;
    }

    const userMessage: ChatMessage = {
      id: createLocalId("user"),
      role: "user",
      meta: "user prompt",
      text: message
    };

    setComposer("");
    setErrorMessage(null);
    setIsSending(true);
    setMessages((current) => [...current, userMessage]);
    appendEvent(setEvents, {
      type: "status",
      title: "请求已发送",
      summary: "正在连接 Runtime 流并等待首个事件。",
      tone: "teal"
    });

    try {
      const session = await ensureRuntimeSession();
      const ensuredThreadId = await ensureThreadFromSession(session);
      const assistantMessageId = createLocalId("assistant");

      setMessages((current) => [
        ...current,
        {
          id: assistantMessageId,
          role: "assistant",
          meta: "runtime stream",
          text: "正在等待首包..."
        }
      ]);

      await streamRuntimeAgentResponse({
        session,
        threadId: ensuredThreadId,
        message,
        onEvent: async (event) => {
          startTransition(() => {
            applyNormalizedEvent({
              event,
              assistantMessageId,
              setErrorMessage,
              setEvents,
              setMessages
            });
          });
        }
      });
    } catch (error) {
      const message = toChatErrorMessage(error);

      startTransition(() => {
        setErrorMessage(message);
        setMessages((current) => [
          ...current,
          {
            id: createLocalId("error"),
            role: "system",
            meta: "runtime error",
            text: message
          }
        ]);
        appendEvent(setEvents, {
          type: "error",
          title: "调用失败",
          summary: message,
          tone: "rose"
        });
      });
    } finally {
      setIsSending(false);
    }
  }

  const suggestedPrompts =
    entry.detailConfig.suggestedPrompts?.length
      ? entry.detailConfig.suggestedPrompts
      : [
          "先告诉我这个 Agent 能做什么",
          "帮我用一个真实问题试试",
          "先创建一个新的对话线程"
        ];

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.14fr)_360px]">
      <div className="grid gap-5">
        <article className="card-panel rounded-[24px] p-5">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[var(--teal-soft)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">
              JWT 会话
            </span>
            <span className="rounded-full bg-[var(--amber-soft)] px-3 py-1 text-xs font-semibold text-[var(--amber)]">
              Stream 主链路
            </span>
            <span className="rounded-full bg-[var(--rose-soft)] px-3 py-1 text-xs font-semibold text-[var(--rose)]">
              Memory Thread
            </span>
          </div>
          <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--text)]">
            对话式 Agent 工作区
          </h3>
          <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
            Product API 负责签发短会话 JWT，浏览器用该 token 直接调用 Mastra Runtime 的公开 Agent
            接口。当前已切到 `stream` 主链路，由桥接层把 Runtime chunk 归一化为标准事件。
          </p>
        </article>

        <article className="card-panel rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
                实时会话
              </h3>
              <p className="mt-1 text-sm leading-7 text-[var(--text-muted)]">
                当前消息历史只在 Mastra memory 中延续，产品域不复制完整对话。
              </p>
            </div>
            <span className="mono rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
              {runtimeSession?.resourceId ?? "pending"}
            </span>
          </div>

          <div className="mt-5 grid gap-3 rounded-[28px] border border-[rgba(18,32,40,0.08)] bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(244,248,247,0.98))] p-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={message.role === "user" ? "ml-auto max-w-[88%]" : "max-w-[92%]"}
              >
                {message.meta ? (
                  <span className="mb-2 block px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {message.meta}
                  </span>
                ) : null}
                <div
                  className={[
                    "rounded-[24px] px-4 py-3 text-sm leading-7",
                    message.role === "user"
                      ? "bg-white text-[var(--text)] shadow-[0_12px_28px_rgba(18,32,40,0.08)]"
                      : message.role === "system"
                        ? "border border-[rgba(188,87,36,0.18)] bg-[rgba(250,236,224,0.78)] text-[var(--text)]"
                        : "bg-[var(--teal-soft)] text-[var(--text)]"
                  ].join(" ")}
                >
                  {message.text}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  setComposer(prompt);
                }}
                className="min-h-12 rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/75 px-4 py-3 text-left text-sm font-medium text-[var(--text)] transition-transform hover:-translate-y-[1px]"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            className="mt-5 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend(composer);
            }}
          >
            <label className="grid gap-2 text-sm font-semibold text-[var(--text)]">
              发起对话
              <textarea
                className="min-h-36 w-full rounded-2xl border border-[rgba(18,32,40,0.12)] bg-white/90 px-4 py-3 text-sm text-[var(--text)] outline-none"
                value={composer}
                onChange={(event) => {
                  setComposer(event.target.value);
                }}
                placeholder={
                  entry.detailConfig.composerPlaceholder ?? "输入你想询问的问题"
                }
              />
            </label>
            {errorMessage ? (
              <p className="rounded-2xl border border-[rgba(188,87,36,0.18)] bg-[rgba(250,236,224,0.66)] px-4 py-3 text-sm leading-7 text-[var(--text)]">
                {errorMessage}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSending ? "正在生成..." : "发送到 Runtime"}
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => {
                  setComposer("");
                }}
                className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                清空输入
              </button>
            </div>
          </form>
        </article>
      </div>

      <div className="grid gap-5">
        <article className="card-panel rounded-[24px] p-5">
          <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
            会话状态
          </h3>
          <div className="mt-4 grid gap-3">
            <StatusMetric
              label="JWT 会话"
              value={runtimeSession === null ? "未创建" : "已创建"}
            />
            <StatusMetric
              label="Memory Thread"
              value={threadId === null ? "待创建" : threadId.slice(0, 8)}
              mono={threadId !== null}
            />
            <StatusMetric
              label="当前模式"
              value={isSending ? "generating" : "ready"}
              mono
            />
          </div>
        </article>

        <article className="card-panel rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
              事件侧轨
            </h3>
            <span className="rounded-full bg-[var(--amber-soft)] px-3 py-1 text-xs font-semibold text-[var(--amber)]">
              normalized
            </span>
          </div>
          <div className="mt-4 grid gap-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="rounded-[22px] border border-[rgba(18,32,40,0.08)] bg-white/78 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong className="block text-base font-semibold text-[var(--text)]">
                      {event.title}
                    </strong>
                    <p className="mt-1 text-sm leading-7 text-[var(--text-muted)]">
                      {event.summary}
                    </p>
                  </div>
                  <span
                    className={[
                      "rounded-full px-3 py-1 text-xs font-semibold",
                      event.tone === "teal"
                        ? "bg-[var(--teal-soft)] text-[var(--teal)]"
                        : event.tone === "amber"
                          ? "bg-[var(--amber-soft)] text-[var(--amber)]"
                          : "bg-[var(--rose-soft)] text-[var(--rose)]"
                    ].join(" ")}
                  >
                    {event.type}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="card-panel rounded-[24px] p-5">
          <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
            当前实现边界
          </h3>
          <ul className="mt-4 grid gap-3 text-sm leading-7 text-[var(--text-muted)]">
            <li className="rounded-2xl border border-[rgba(18,32,40,0.08)] bg-white/72 px-4 py-3">
              浏览器只拿到短生命周期、用户隔离的 Runtime JWT，不接触服务端高权限密钥。
            </li>
            <li className="rounded-2xl border border-[rgba(18,32,40,0.08)] bg-white/72 px-4 py-3">
              `packages/ai-sdk` 负责把 Runtime 流转成标准事件，聊天区和事件侧轨共享同一份归一化结果。
            </li>
            <li className="rounded-2xl border border-[rgba(18,32,40,0.08)] bg-white/72 px-4 py-3">
              当 Runtime 服务未启动、跨域未放通或返回未知结构时，工作区会回落到明确错误态。
            </li>
          </ul>
        </article>
      </div>
    </div>
  );
}

function StatusMetric(props: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-[18px] border border-[rgba(18,32,40,0.08)] bg-white/72 p-4">
      <span className="text-sm text-[var(--text-muted)]">{props.label}</span>
      <strong
        className={[
          "mt-2 block text-[1.1rem] font-semibold tracking-[-0.03em] text-[var(--text)]",
          props.mono ? "mono" : ""
        ].join(" ")}
      >
        {props.value}
      </strong>
    </div>
  );
}

function appendEvent(
  setEvents: Dispatch<SetStateAction<ChatEvent[]>>,
  event: Omit<ChatEvent, "id">
) {
  setEvents((current) => [
    {
      id: createLocalId(event.type),
      ...event
    },
    ...current
  ].slice(0, 8));
}

function createLocalId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function truncateText(text: string, maxLength: number) {
  return text.length <= maxLength ? text : `${text.slice(0, maxLength)}...`;
}

function toChatErrorMessage(error: unknown) {
  if (error instanceof AgentChatRuntimeError) {
    return error.message;
  }

  return error instanceof Error ? error.message : "调用 Runtime 失败。";
}

function applyNormalizedEvent(input: {
  event: NormalizedRunEvent;
  assistantMessageId: string;
  setErrorMessage: Dispatch<SetStateAction<string | null>>;
  setEvents: Dispatch<SetStateAction<ChatEvent[]>>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
}) {
  const event = input.event;

  if (event.type === "status") {
    appendEvent(input.setEvents, {
      type: "status",
      title: mapStatusTitle(event.status),
      summary: event.message ?? `Runtime 当前处于 ${event.status} 状态。`,
      tone: event.status === "failed" || event.status === "cancelled" ? "rose" : "teal"
    });
    return;
  }

  if (event.type === "message") {
    appendAssistantDelta(
      input.setMessages,
      input.assistantMessageId,
      event.delta ?? event.text
    );
    appendEvent(input.setEvents, {
      type: "message",
      title: "收到流式文本",
      summary: truncateText(event.text, 96),
      tone: "teal"
    });
    return;
  }

  if (event.type === "artifact") {
    appendEvent(input.setEvents, {
      type: "artifact",
      title: event.title,
      summary: `Runtime 返回了 ${event.kind} 产物，后续可接入专用 renderer。`,
      tone: "amber"
    });
    return;
  }

  if (event.type === "error") {
    input.setErrorMessage(event.message);
    input.setMessages((current) => [
      ...current,
      {
        id: createLocalId("runtime-error"),
        role: "system",
        meta: "runtime error",
        text: event.message
      }
    ]);
    appendEvent(input.setEvents, {
      type: "error",
      title: "流式调用失败",
      summary: event.message,
      tone: "rose"
    });
    return;
  }

  appendEvent(input.setEvents, {
    type: "done",
    title: "本轮完成",
    summary: "Runtime 已结束当前流式回复。",
    tone: "amber"
  });
  finalizeAssistantMessage(input.setMessages, input.assistantMessageId);
}

function appendAssistantDelta(
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>,
  assistantMessageId: string,
  delta: string
) {
  if (delta.trim() === "") {
    return;
  }

  setMessages((current) =>
    current.map((message) => {
      if (message.id !== assistantMessageId) {
        return message;
      }

      const nextText =
        message.text === "正在等待首包..." ? delta : `${message.text}${delta}`;

      return {
        ...message,
        text: nextText
      };
    })
  );
}

function finalizeAssistantMessage(
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>,
  assistantMessageId: string
) {
  setMessages((current) =>
    current.map((message) => {
      if (message.id !== assistantMessageId) {
        return message;
      }

      return {
        ...message,
        meta: "runtime response",
        text: message.text === "正在等待首包..." ? "本轮没有返回可见文本。" : message.text
      };
    })
  );
}

function mapStatusTitle(status: RunStatus) {
  switch (status) {
    case "pending":
      return "等待执行";
    case "running":
      return "正在执行";
    case "waiting_input":
      return "等待进一步输入";
    case "completed":
      return "执行完成";
    case "failed":
      return "执行失败";
    case "cancelled":
      return "执行已取消";
  }
}
