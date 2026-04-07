"use client";

import Link from "next/link";
import { startTransition, useEffect, useState } from "react";

import type { AgentEntryListItem } from "@agents-use/shared";

import { loadAgentEntryList } from "./agent-entries-api";

type LoadStatus = "loading" | "success" | "empty" | "error";

export function AgentPlazaList(props: {
  initialEntries?: AgentEntryListItem[];
  initialErrorMessage?: string | null;
}) {
  const hasInitialEntries = props.initialEntries !== undefined;
  const hasInitialError = props.initialErrorMessage !== undefined;
  const [entries, setEntries] = useState<AgentEntryListItem[]>(props.initialEntries ?? []);
  const [status, setStatus] = useState<LoadStatus>(() => {
    if (hasInitialError && props.initialErrorMessage) {
      return "error";
    }

    if (hasInitialEntries) {
      return (props.initialEntries?.length ?? 0) === 0 ? "empty" : "success";
    }

    return "loading";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(
    props.initialErrorMessage ?? null
  );

  useEffect(() => {
    void refreshAgentEntries(setEntries, setStatus, setErrorMessage, {
      background: hasInitialEntries || hasInitialError
    });
  }, [hasInitialEntries, hasInitialError, props.initialErrorMessage]);

  if (status === "loading") {
    return <AgentListLoadingState />;
  }

  if (status === "error") {
    return (
      <article className="card-panel rounded-[24px] p-6" aria-live="assertive">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="rose">加载失败</StatusBadge>
          <StatusBadge tone="amber">错误态</StatusBadge>
        </div>
        <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--text)]">
          暂时无法加载 Agent 广场
        </h3>
        <p className="mt-3 max-w-[56ch] text-sm leading-7 text-[var(--text-muted)]">
          {errorMessage ?? "请求 Product API 失败。请稍后重试。"}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void refreshAgentEntries(setEntries, setStatus, setErrorMessage);
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)]"
          >
            重新加载
          </button>
          <Link
            href="/history"
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
          >
            查看历史
          </Link>
        </div>
      </article>
    );
  }

  if (status === "empty") {
    return (
      <article className="card-panel rounded-[24px] p-6" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="amber">空态</StatusBadge>
          <StatusBadge tone="teal">active 结果为 0</StatusBadge>
        </div>
        <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--text)]">
          当前暂无可用 Agent
        </h3>
        <p className="mt-3 max-w-[56ch] text-sm leading-7 text-[var(--text-muted)]">
          后端已执行可见性过滤。若你刚完成配置，请稍后重新加载，或检查 Entry 是否已切换到
          `active`。
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={() => {
              void refreshAgentEntries(setEntries, setStatus, setErrorMessage);
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
          >
            重新检查
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="grid gap-5">
      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <article className="card-panel rounded-[24px] p-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="teal">已接 Product API</StatusBadge>
            <StatusBadge tone="amber">仅展示 active</StatusBadge>
          </div>
          <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--text)]">
            当前共有 {entries.length} 个可直接进入的 Agent
          </h3>
          <p className="mt-3 max-w-[58ch] text-sm leading-7 text-[var(--text-muted)]">
            列表页只保留用户选 Agent 所需的信息：名称、简介、分类和状态。进入详情页后再承接参数输入与
            Run 创建。
          </p>
        </article>
        <article className="card-panel rounded-[24px] p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <MetricBox label="列表状态" value="active" mono />
            <MetricBox label="卡片动作" value="详情跳转" />
            <MetricBox label="排序方式" value="sortOrder" mono />
          </div>
        </article>
      </section>

      <section
        className="grid gap-5 xl:grid-cols-3"
        aria-label="Agent 广场列表"
      >
        {entries.map((entry) => (
          <AgentListCard key={entry.id} entry={entry} />
        ))}
      </section>
    </div>
  );
}

async function refreshAgentEntries(
  setEntries: (entries: AgentEntryListItem[]) => void,
  setStatus: (status: LoadStatus) => void,
  setErrorMessage: (message: string | null) => void,
  options: {
    background?: boolean;
  } = {}
) {
  if (!options.background) {
    setStatus("loading");
    setErrorMessage(null);
  }

  try {
    const nextEntries = await loadAgentEntryList();

    startTransition(() => {
      setEntries(nextEntries);
      setStatus(nextEntries.length === 0 ? "empty" : "success");
    });
  } catch (error) {
    startTransition(() => {
      if (options.background) {
        setErrorMessage(
          error instanceof Error ? error.message : "请求 Product API 失败。"
        );

        return;
      }

      setEntries([]);
      setStatus("error");
      setErrorMessage(
        error instanceof Error ? error.message : "请求 Product API 失败。"
      );
    });
  }
}

function AgentListLoadingState() {
  return (
    <div className="grid gap-5" aria-live="polite" aria-busy="true">
      <article className="card-panel rounded-[24px] p-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="rose">加载中</StatusBadge>
          <StatusBadge tone="teal">首屏请求</StatusBadge>
        </div>
        <h3 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[var(--text)]">
          正在读取 Agent 广场列表
        </h3>
        <div className="artifact-preview-light mt-4" aria-hidden="true" />
      </article>
      <section className="grid gap-5 xl:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }).map((_, index) => (
          <article key={index} className="card-panel rounded-[24px] p-5">
            <div className="artifact-preview-light h-[220px]" />
          </article>
        ))}
      </section>
    </div>
  );
}

function AgentListCard({ entry }: { entry: AgentEntryListItem }) {
  return (
    <article className="card-panel rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="teal">{entry.category}</StatusBadge>
            <StatusBadge tone="amber">{entry.status}</StatusBadge>
          </div>
          <h3 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-[var(--text)]">
            {entry.name}
          </h3>
        </div>
        <span className="mono rounded-full bg-[var(--teal-soft)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">
          #{entry.sortOrder}
        </span>
      </div>
      <p className="mt-4 text-sm leading-7 text-[var(--text-muted)]">{entry.description}</p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-sm text-[var(--text-muted)]">可进入详情页查看输入说明</span>
        <Link
          href={`/agents/${entry.key}`}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)]"
        >
          查看详情
        </Link>
      </div>
    </article>
  );
}

function MetricBox(props: { label: string; value: string; mono?: boolean }) {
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

function StatusBadge(props: {
  children: string;
  tone: "teal" | "amber" | "rose";
}) {
  const toneClassName =
    props.tone === "teal"
      ? "bg-[var(--teal-soft)] text-[var(--teal)]"
      : props.tone === "amber"
        ? "bg-[var(--amber-soft)] text-[var(--amber)]"
        : "bg-[var(--rose-soft)] text-[var(--rose)]";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${toneClassName}`}>
      {props.children}
    </span>
  );
}
