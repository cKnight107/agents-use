"use client";

import { useMemo, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpIcon, SquareIcon } from "lucide-react";

import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAssistantRuntime,
  useThread
} from "@assistant-ui/react";
import {
  AssistantChatTransport,
  useChatRuntime
} from "@assistant-ui/react-ai-sdk";

import type { AgentEntry } from "@agents-use/shared";

import {
  AgentChatRuntimeError,
  createRuntimeThread,
  requestRuntimeChatSession,
  type RuntimeThreadRecord
} from "./agent-chat-runtime";

function MarkdownTextPart(props: { text: string }) {
  return (
    <div className="chat-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, ...componentProps }) => (
            <a
              {...componentProps}
              target="_blank"
              rel="noreferrer"
            />
          )
        }}
      >
        {props.text}
      </ReactMarkdown>
    </div>
  );
}

const messageContentComponents = {
  Text: MarkdownTextPart
} as const;

function UserMessage() {
  return (
    <MessagePrimitive.Root className="chat-message-enter mx-auto flex w-full max-w-3xl justify-end">
      <div className="max-w-[min(88%,42rem)] rounded-[30px] border border-[rgba(18,32,40,0.06)] bg-[rgba(244,247,249,0.96)] px-5 py-4 text-sm leading-7 text-[var(--text)] shadow-[0_10px_24px_rgba(15,23,42,0.05)]">
        <div className="whitespace-pre-wrap">
          <MessagePrimitive.Content components={messageContentComponents} />
        </div>
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="chat-message-enter mx-auto flex w-full max-w-3xl gap-3">
      <div
        aria-hidden="true"
        className="chat-float-soft mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[linear-gradient(135deg,#2563eb,#60a5fa)] shadow-[0_0_0_6px_rgba(37,99,235,0.08)]"
      />
      <div className="min-w-0 flex-1 px-1 py-1 text-sm leading-7 text-[var(--text)]">
        <div className="whitespace-pre-wrap">
          <MessagePrimitive.Content components={messageContentComponents} />
        </div>
      </div>
    </MessagePrimitive.Root>
  );
}

function SystemMessage() {
  return (
    <MessagePrimitive.Root className="chat-message-enter mx-auto w-full max-w-3xl">
      <div className="rounded-[24px] border border-[rgba(188,87,36,0.14)] bg-[rgba(250,236,224,0.72)] px-4 py-3 text-sm leading-7 text-[var(--text)]">
        <div className="whitespace-pre-wrap">
          <MessagePrimitive.Content components={messageContentComponents} />
        </div>
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantComposer(props: {
  agentName: string;
  placeholder: string;
  suggestedPrompts: string[];
}) {
  const runtime = useAssistantRuntime();
  const isEmpty = useThread((state) => state.messages.length === 0);
  const isRunning = useThread((state) => state.isRunning);

  function handleUsePrompt(prompt: string) {
    runtime.thread.composer.setText(prompt);
  }

  return (
    <div className="chat-fade-up sticky bottom-0 z-10 mt-auto border-t border-[rgba(18,32,40,0.06)] bg-[linear-gradient(180deg,rgba(249,250,251,0.12),rgba(249,250,251,0.92)_18%,rgba(249,250,251,0.98))] px-3 pb-3 pt-6 backdrop-blur md:px-6 md:pb-5">
      <div className="mx-auto w-full max-w-3xl">
        {isEmpty ? (
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            {props.suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleUsePrompt(prompt)}
                className="min-h-11 rounded-full border border-[rgba(18,32,40,0.06)] bg-white px-4 py-2 text-sm font-medium text-[var(--text)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(37,99,235,0.18)] hover:bg-[rgba(37,99,235,0.05)]"
              >
                {prompt}
              </button>
            ))}
          </div>
        ) : null}
        <ComposerPrimitive.Root className="chat-composer-surface grid gap-3 rounded-[28px] border border-[rgba(18,32,40,0.08)] bg-white p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
          <label className="grid gap-2">
            <span className="sr-only">对 {props.agentName} 发起对话</span>
            <ComposerPrimitive.Input
              autoFocus
              submitMode="enter"
              aria-describedby="agent-chat-composer-hint"
              aria-label={`给 ${props.agentName} 发消息`}
            placeholder={props.placeholder}
            rows={1}
            className="min-h-14 w-full resize-none border-none bg-transparent px-3 py-2 text-sm leading-7 text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
            />
          </label>
          <div className="flex items-center justify-between gap-3">
            <p
              id="agent-chat-composer-hint"
              className="text-xs leading-6 text-[var(--text-muted)]"
            >
              可以直接输入问题，也可以继续追问
            </p>
            {isRunning ? (
              <ComposerPrimitive.Cancel asChild>
                <button
                  type="button"
                  aria-label="停止生成"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#2563eb,#3b82f6)] text-white shadow-[0_12px_28px_rgba(37,99,235,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_rgba(37,99,235,0.28)]"
                >
                  <SquareIcon className="h-3.5 w-3.5 fill-current" />
                </button>
              </ComposerPrimitive.Cancel>
            ) : (
              <ComposerPrimitive.Send asChild>
                <button
                  type="submit"
                  aria-label="发送消息"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#2563eb,#3b82f6)] text-white shadow-[0_12px_28px_rgba(37,99,235,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_rgba(37,99,235,0.28)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ArrowUpIcon className="h-4 w-4" />
                </button>
              </ComposerPrimitive.Send>
            )}
          </div>
          {isRunning ? (
            <p className="px-3 text-sm leading-6 text-[var(--text-muted)]">
              正在生成回答…
            </p>
          ) : null}
        </ComposerPrimitive.Root>
      </div>
    </div>
  );
}

function AgentAssistantThreadBody({ entry }: { entry: AgentEntry }) {
  const suggestedPrompts =
    entry.detailConfig.suggestedPrompts?.length
      ? entry.detailConfig.suggestedPrompts.slice(0, 3)
      : [
          "先告诉我这个 Agent 能做什么",
          "帮我用一个真实问题试试",
          "先创建一个新的对话线程"
        ];

  return (
    <ThreadPrimitive.Root className="chat-shell-enter flex h-[calc(100dvh-10.5rem)] max-h-[calc(100dvh-10.5rem)] min-h-[calc(100dvh-10.5rem)] flex-col overflow-hidden rounded-[32px] border border-[rgba(18,32,40,0.06)] bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(249,250,251,0.98))] shadow-[0_24px_72px_rgba(15,23,42,0.06)]">
      <div className="border-b border-[rgba(18,32,40,0.06)] px-4 py-5 md:px-6">
        <div className="chat-fade-up mx-auto w-full max-w-2xl text-center">
          <h2 className="text-[1.9rem] font-semibold tracking-[-0.04em] text-[var(--text)]">
            {entry.name}
          </h2>
          <p className="mx-auto mt-2 max-w-[34rem] text-sm leading-7 text-[var(--text-muted)]">
            {entry.detailConfig.summary ?? entry.description}
          </p>
        </div>
      </div>

      <ThreadPrimitive.Viewport className="relative min-h-0 flex-1 overflow-y-auto px-3 pt-4 md:px-6 md:pt-6">
        <ThreadPrimitive.Empty>
          <div className="chat-fade-up mx-auto mt-[12vh] w-full max-w-xl rounded-[32px] border border-[rgba(18,32,40,0.06)] bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(239,246,255,0.88))] px-6 py-8 text-center shadow-[0_20px_52px_rgba(37,99,235,0.08)]">
            <div className="chat-float-soft mx-auto h-14 w-14 rounded-full bg-[radial-gradient(circle_at_30%_30%,#93c5fd,#2563eb)] shadow-[0_18px_40px_rgba(37,99,235,0.2)]">
            </div>
            <h3 className="mt-5 text-[1.7rem] font-semibold tracking-[-0.04em] text-[var(--text)]">
              想问什么，直接说
            </h3>
            <p className="mt-3 text-sm leading-7 text-[var(--text-muted)]">
              {entry.detailConfig.welcomeMessage ??
                "你好，我已经准备好连接 Mastra Runtime。你可以直接开始提问。"}
            </p>
          </div>
        </ThreadPrimitive.Empty>

        <div className="pb-8">
          <ThreadPrimitive.Messages
            components={{
              UserMessage,
              AssistantMessage,
              SystemMessage
            }}
          />
        </div>

        <ThreadPrimitive.ViewportFooter className="pointer-events-none sticky bottom-5 flex justify-end px-2">
          <ThreadPrimitive.ScrollToBottom className="pointer-events-auto inline-flex min-h-10 items-center justify-center rounded-full border border-[rgba(18,32,40,0.06)] bg-white/94 px-4 text-xs font-medium text-[var(--text-muted)] shadow-[0_12px_24px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:text-[var(--text)]">
            回到底部
          </ThreadPrimitive.ScrollToBottom>
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>

      <AssistantComposer
        agentName={entry.name}
        placeholder={entry.detailConfig.composerPlaceholder ?? "给这个 Agent 发消息"}
        suggestedPrompts={suggestedPrompts}
      />
    </ThreadPrimitive.Root>
  );
}

export function AgentAssistantWorkspace({ entry }: { entry: AgentEntry }) {
  const runtimeSessionRef = useRef<Awaited<
    ReturnType<typeof requestRuntimeChatSession>
  > | null>(null);
  const threadRef = useRef<RuntimeThreadRecord | null>(null);
  const threadModeRef = useRef<"pending" | "ready" | "unsupported">("pending");
  const pendingThreadRef = useRef<
    Promise<{
      resourceId: string;
      threadId: string | null;
    }> | null
  >(null);
  const transport = useMemo(
    () => {
      async function ensureRuntimeThreadBinding() {
        const currentSession = runtimeSessionRef.current;
        const currentThread = threadRef.current;

        if (currentSession !== null && currentThread !== null) {
          return {
            resourceId: currentSession.resourceId,
            threadId: currentThread.id
          };
        }

        if (currentSession !== null && threadModeRef.current === "unsupported") {
          return {
            resourceId: currentSession.resourceId,
            threadId: null
          };
        }

        if (pendingThreadRef.current !== null) {
          return pendingThreadRef.current;
        }

        const pendingThread = (async () => {
          const session =
            runtimeSessionRef.current ??
            (await requestRuntimeChatSession({
              agentId: entry.targetId
            }));

          runtimeSessionRef.current = session;

          if (threadModeRef.current !== "unsupported") {
            try {
              const thread =
                threadRef.current ??
                (await createRuntimeThread({
                  session,
                  title: `${entry.name} 会话`
                }));

              threadRef.current = thread;
              threadModeRef.current = "ready";
            } catch (error) {
              if (isThreadUnsupportedError(error)) {
                threadModeRef.current = "unsupported";
                threadRef.current = null;
              } else {
                throw error;
              }
            }
          }

          return {
            resourceId: session.resourceId,
            threadId: threadRef.current?.id ?? null
          };
        })().finally(() => {
          pendingThreadRef.current = null;
        });

        pendingThreadRef.current = pendingThread;

        return pendingThread;
      }

      return new AssistantChatTransport({
        api: `/api/chat/${encodeURIComponent(entry.targetId)}`,
        prepareSendMessagesRequest: async (options) => {
          const binding = await ensureRuntimeThreadBinding();

          return {
            ...(options.headers === undefined ? {} : { headers: options.headers }),
            body: {
              ...(options.body ?? {}),
              ...(binding.threadId === null ? {} : { id: binding.threadId }),
              messages: options.messages,
              trigger: options.trigger,
              messageId: options.messageId,
              metadata: options.requestMetadata,
              ...(binding.threadId === null
                ? {}
                : {
                    memory: {
                      thread: binding.threadId,
                      resource: binding.resourceId
                    }
                  })
            }
          };
        }
      });
    },
    [entry.targetId]
  );
  const runtime = useChatRuntime({
    transport
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AgentAssistantThreadBody entry={entry} />
    </AssistantRuntimeProvider>
  );
}

function isThreadUnsupportedError(error: unknown) {
  return error instanceof AgentChatRuntimeError && error.statusCode === 400;
}
