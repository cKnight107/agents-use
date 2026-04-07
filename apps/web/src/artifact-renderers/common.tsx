import type { ReactNode } from "react";

import type { AgentEntry, ArtifactInput, Run } from "@agents-use/shared";

export type ArtifactRendererKey =
  | "generic"
  | "lesson-prep-result"
  | "steps"
  | "task-result"
  | "weather-result";

export type ArtifactRendererContext = {
  agentEntry: AgentEntry;
  artifact: ArtifactInput;
  run: Run;
};

export type ArtifactWorkspaceProps = {
  agentEntry: AgentEntry;
  artifacts: ArtifactInput[];
  run: Run;
};

export type ArtifactRendererComponent = (props: {
  artifact: ArtifactInput;
}) => ReactNode;

export function ArtifactFrame(props: {
  artifact: ArtifactInput;
  children: ReactNode;
  rendererLabel: string;
  rendererTone: "amber" | "rose" | "teal";
}) {
  return (
    <article className="rounded-[24px] border border-[rgba(255,255,255,0.08)] bg-white/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <strong className="block text-base font-semibold text-[var(--text-inverse)]">
            {props.artifact.title}
          </strong>
          <p className="mt-1 text-sm leading-7 text-[rgba(230,235,238,0.72)]">
            {formatArtifactKind(props.artifact.kind)} · 已按当前 workflow 选择结果展示器
          </p>
        </div>
        <RendererPill tone={props.rendererTone}>{props.rendererLabel}</RendererPill>
      </div>
      <div className="mt-4 grid gap-3">{props.children}</div>
      <details className="rounded-[20px] border border-[rgba(255,255,255,0.08)] bg-[rgba(4,8,11,0.28)] px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold text-[rgba(240,244,246,0.92)]">
          查看原始 JSON
        </summary>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-[rgba(255,255,255,0.04)] p-4 text-xs leading-6 text-[rgba(230,235,238,0.78)]">
          {JSON.stringify(props.artifact.payload, null, 2)}
        </pre>
      </details>
    </article>
  );
}

export function SectionCard(props: {
  children: ReactNode;
  title: string;
  tone: "amber" | "rose" | "teal";
}) {
  return (
    <section className="rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-white/6 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <strong className="text-base font-semibold text-[var(--text-inverse)]">
          {props.title}
        </strong>
        <RendererPill tone={props.tone}>{getToneLabel(props.tone)}</RendererPill>
      </div>
      <div className="mt-3 grid gap-3">{props.children}</div>
    </section>
  );
}

export function TeachingMetricCard(props: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-white/6 p-4">
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[rgba(230,235,238,0.58)]">
        {props.label}
      </span>
      <strong className="mt-3 block text-lg font-semibold tracking-[-0.02em] text-[var(--text-inverse)]">
        {props.value}
      </strong>
    </div>
  );
}

export function SmartJsonValue({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <PlainTextCard text="无数据" muted />;
  }

  if (typeof value === "string") {
    return <PlainTextCard text={value} />;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return <PlainTextCard text={String(value)} />;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <PlainTextCard text="空数组" muted />;
    }

    if (value.every(isScalarValue)) {
      return (
        <div className="flex flex-wrap gap-2">
          {value.map((item, index) => (
            <RendererPill key={`${String(item)}-${index}`} tone="teal">
              {formatScalarValue(item)}
            </RendererPill>
          ))}
        </div>
      );
    }

    return (
      <div className="grid gap-3">
        {value.map((item, index) => (
          <div
            key={index}
            className="rounded-[20px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.04)] p-4"
          >
            <strong className="block text-sm font-semibold text-[var(--text-inverse)]">
              条目 {index + 1}
            </strong>
            <div className="mt-3">
              <SmartJsonValue value={item} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isPlainRecord(value)) {
    const entries = Object.entries(value);

    if (entries.length === 0) {
      return <PlainTextCard text="空对象" muted />;
    }

    const scalarEntries = entries.filter(([, entryValue]) => isScalarValue(entryValue));
    const complexEntries = entries.filter(([, entryValue]) => !isScalarValue(entryValue));

    return (
      <div className="grid gap-3">
        {scalarEntries.length > 0 ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            {scalarEntries.map(([key, entryValue]) => (
              <div
                key={key}
                className="rounded-[20px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.04)] p-4"
              >
                <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[rgba(230,235,238,0.58)]">
                  {formatKeyLabel(key)}
                </dt>
                <dd className="mt-2 text-sm leading-7 text-[var(--text-inverse)]">
                  {formatScalarValue(entryValue)}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {complexEntries.map(([key, entryValue]) => (
          <div
            key={key}
            className="rounded-[20px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.04)] p-4"
          >
            <strong className="block text-sm font-semibold text-[var(--text-inverse)]">
              {formatKeyLabel(key)}
            </strong>
            <div className="mt-3">
              <SmartJsonValue value={entryValue} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <pre className="overflow-x-auto rounded-2xl bg-[rgba(255,255,255,0.04)] p-4 text-xs leading-6 text-[rgba(230,235,238,0.78)]">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function PlainTextCard(props: { text: string; muted?: boolean }) {
  return (
    <div className="rounded-[20px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.04)] px-4 py-4">
      <p
        className={[
          "text-sm leading-7",
          props.muted
            ? "text-[rgba(230,235,238,0.58)]"
            : "text-[rgba(240,244,246,0.92)]"
        ].join(" ")}
      >
        {props.text}
      </p>
    </div>
  );
}

export function RendererPill(props: {
  children: ReactNode;
  tone: "amber" | "rose" | "teal";
}) {
  const toneClassMap = {
    teal: "bg-[rgba(15,143,135,0.16)] text-[#8ee5de]",
    amber: "bg-[rgba(217,119,6,0.18)] text-[#ffd49a]",
    rose: "bg-[rgba(211,93,110,0.18)] text-[#ffc2cb]"
  } as const;

  return (
    <span
      className={[
        "inline-flex min-h-9 items-center justify-center rounded-full px-3 text-xs font-semibold",
        toneClassMap[props.tone]
      ].join(" ")}
    >
      {props.children}
    </span>
  );
}

export function formatKeyLabel(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatScalarValue(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}

export function pickFirstString(
  value: unknown,
  candidates: string[]
): string | null {
  if (!isPlainRecord(value)) {
    return null;
  }

  for (const candidate of candidates) {
    const current = value[candidate];

    if (typeof current === "string" && current.trim().length > 0) {
      return current;
    }
  }

  return null;
}

export function readTaskResultPayload(artifact: ArtifactInput) {
  return artifact.payload.result ?? artifact.payload;
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isScalarValue(
  value: unknown
): value is boolean | number | string {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function formatArtifactKind(kind: string) {
  switch (kind) {
    case "task-result":
      return "任务结果";
    case "steps":
      return "步骤轨迹";
    case "markdown":
      return "Markdown";
    case "table":
      return "表格";
    case "code":
      return "代码";
    case "form":
      return "表单";
    case "file-list":
      return "文件列表";
    default:
      return kind;
  }
}

function getToneLabel(tone: "amber" | "rose" | "teal") {
  switch (tone) {
    case "amber":
      return "摘要";
    case "rose":
      return "轨迹";
    case "teal":
    default:
      return "卡片";
  }
}
