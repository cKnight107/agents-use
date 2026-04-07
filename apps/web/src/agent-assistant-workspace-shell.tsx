"use client";

import dynamic from "next/dynamic";

import type { AgentEntry } from "@agents-use/shared";

const AgentAssistantWorkspace = dynamic(
  () => import("./agent-assistant-workspace").then((module) => module.AgentAssistantWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100dvh-10.5rem)] max-h-[calc(100dvh-10.5rem)] min-h-[calc(100dvh-10.5rem)] flex-col overflow-hidden rounded-[32px] border border-[rgba(18,32,40,0.08)] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(249,250,251,0.98))] shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
        <div className="border-b border-[rgba(18,32,40,0.08)] px-4 py-4 md:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--text)]">
              正在初始化聊天工作区
            </h3>
            <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
              Assistant UI 会在客户端挂载后显示消息流和底部输入条。
            </p>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden px-4 py-6 md:px-6">
          <div className="mx-auto mt-[12vh] w-full max-w-2xl rounded-[32px] border border-[rgba(18,32,40,0.08)] bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(239,246,255,0.92))] px-6 py-8 text-center shadow-[0_24px_64px_rgba(37,99,235,0.08)]">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[linear-gradient(135deg,#dbeafe,#eff6ff)]" />
            <div className="mt-5 h-7 rounded-full bg-[rgba(18,32,40,0.06)]" />
            <div className="mx-auto mt-3 h-4 max-w-[28rem] rounded-full bg-[rgba(18,32,40,0.06)]" />
            <div className="mx-auto mt-2 h-4 max-w-[20rem] rounded-full bg-[rgba(18,32,40,0.05)]" />
          </div>
        </div>
      </div>
    )
  }
);

export function AgentAssistantWorkspaceShell({ entry }: { entry: AgentEntry }) {
  return <AgentAssistantWorkspace entry={entry} />;
}
