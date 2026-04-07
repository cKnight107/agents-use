"use client";

import { startTransition, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import type { AgentEntry } from "@agents-use/shared";

import type { EntryFormFieldNode } from "./entry-form-schema";
import { collectFormInput, getEntryFormModel } from "./entry-form-schema";
import { createRun, RunsApiError } from "./runs-api";

export function EntryExecutionForm({ entry }: { entry: AgentEntry }) {
  const router = useRouter();
  const model = useMemo(() => getEntryFormModel(entry), [entry]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (model.mode === "none") {
    return (
      <div className="mt-4 rounded-3xl border border-dashed border-[rgba(18,32,40,0.16)] bg-white/55 p-5">
        <p className="text-sm leading-7 text-[var(--text-muted)]">
          当前条目没有声明可执行的结构化输入。请联系管理员补充 workflow schema 或
          `detailConfig.formSchema`。
        </p>
      </div>
    );
  }

  async function handleSubmit(formData: FormData) {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const runInput = collectFormInput(model, formData);
      const result = await createRun({
        agentEntryId: entry.id,
        runInput
      });

      startTransition(() => {
        router.push(result.redirectPath ?? `/runs/${result.runId}`);
      });
    } catch (error) {
      setErrorMessage(
        error instanceof RunsApiError || error instanceof Error
          ? error.message
          : "执行失败。"
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      className="mt-4 grid gap-4"
      action={(formData) => {
        void handleSubmit(formData);
      }}
    >
      {model.mode === "json" ? (
        <label className="grid gap-2 text-sm font-semibold text-[var(--text)]">
          结构化输入 JSON
          <textarea
            name="rootJson"
            className="min-h-40 w-full rounded-2xl border border-[rgba(18,32,40,0.12)] bg-white/90 px-4 py-3 font-mono text-sm text-[var(--text)] outline-none"
            defaultValue={model.defaultValue}
            placeholder={model.defaultValue}
          />
          <p className="text-xs font-normal leading-6 text-[var(--text-muted)]">
            {model.description}
          </p>
        </label>
      ) : (
        model.fields.map((field) => (
          <SchemaField key={field.name} field={field} depth={0} />
        ))
      )}
      {errorMessage ? (
        <p className="rounded-2xl border border-[rgba(188,87,36,0.18)] bg-[rgba(250,236,224,0.66)] px-4 py-3 text-sm leading-7 text-[var(--text)]">
          {errorMessage}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--teal),#27b8ae)] px-4 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(15,143,135,0.22)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "正在执行..."
            : entry.detailConfig.submitLabel ?? "开始执行"}
        </button>
        <button
          type="reset"
          disabled={isSubmitting}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[rgba(18,32,40,0.1)] bg-white/70 px-4 text-sm font-semibold text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          重置输入
        </button>
      </div>
    </form>
  );
}

function SchemaField(props: {
  depth: number;
  field: EntryFormFieldNode;
}) {
  const { field } = props;

  if (field.kind === "group") {
    return (
      <section
        className={[
          "grid gap-3 rounded-[28px] border border-[rgba(18,32,40,0.08)] bg-[rgba(255,255,255,0.72)] p-4",
          props.depth > 0 ? "ml-2 border-dashed bg-[rgba(248,251,252,0.92)]" : ""
        ].join(" ")}
      >
        <div className="grid gap-1">
          <strong className="text-sm font-semibold text-[var(--text)]">
            {`${field.label}${field.required ? " *" : ""}`}
          </strong>
          {field.description ? (
            <p className="text-xs leading-6 text-[var(--text-muted)]">
              {field.description}
            </p>
          ) : null}
        </div>
        <div className="grid gap-3">
          {field.children.map((child) => (
            <SchemaField
              key={`${field.name}-${child.name}`}
              field={child}
              depth={props.depth + 1}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <label className="grid gap-2 text-sm font-semibold text-[var(--text)]">
      {`${field.label}${field.required ? " *" : ""}`}
      {renderControl(field)}
      <FieldMeta field={field} />
    </label>
  );
}

function renderControl(field: Exclude<EntryFormFieldNode, { kind: "group" }>) {
  const baseClassName =
    "w-full rounded-2xl border border-[rgba(18,32,40,0.12)] bg-white/90 px-4 text-sm text-[var(--text)] outline-none";

  if (field.kind === "textarea") {
    return (
      <textarea
        name={field.inputName}
        required={field.required}
        className={`min-h-32 ${baseClassName} py-3`}
        defaultValue={typeof field.defaultValue === "string" ? field.defaultValue : ""}
        placeholder={field.placeholder}
      />
    );
  }

  if (field.kind === "json") {
    return (
      <textarea
        name={field.inputName}
        required={field.required}
        className="min-h-36 w-full rounded-2xl border border-[rgba(18,32,40,0.12)] bg-[rgba(13,18,24,0.92)] px-4 py-3 font-mono text-sm text-white outline-none"
        defaultValue={field.defaultValue}
        placeholder={field.defaultValue}
      />
    );
  }

  if (field.kind === "select") {
    return (
      <select
        name={field.inputName}
        required={field.required}
        className={`h-12 ${baseClassName}`}
        defaultValue={field.defaultValue}
      >
        {field.options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }

  if (field.kind === "checkbox") {
    return (
      <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-[rgba(18,32,40,0.12)] bg-white/90 px-4 text-sm font-normal text-[var(--text)]">
        <input
          name={field.inputName}
          type="checkbox"
          defaultChecked={field.defaultValue === true}
          className="h-4 w-4 rounded border-[rgba(18,32,40,0.2)]"
        />
        <span>启用此项</span>
      </label>
    );
  }

  if (field.kind === "number") {
    return (
      <input
        name={field.inputName}
        type="number"
        required={field.required}
        className={`h-12 ${baseClassName}`}
        defaultValue={typeof field.defaultValue === "number" ? field.defaultValue : undefined}
        placeholder={field.placeholder}
      />
    );
  }

  return (
    <input
      name={field.inputName}
      required={field.required}
      className={`h-12 ${baseClassName}`}
      defaultValue={
        field.kind === "tags"
          ? field.defaultValue?.join(", ") ?? ""
          : typeof field.defaultValue === "string"
            ? field.defaultValue
            : ""
      }
      placeholder={field.kind === "tags" || field.kind === "text" ? field.placeholder : undefined}
    />
  );
}

function FieldMeta(props: {
  field: Exclude<EntryFormFieldNode, { kind: "group" }>;
}) {
  const { field } = props;

  if (!field.description && field.kind !== "json" && !field.format) {
    return null;
  }

  return (
    <div className="grid gap-1">
      {field.description ? (
        <p className="text-xs font-normal leading-6 text-[var(--text-muted)]">
          {field.description}
        </p>
      ) : null}
      {field.kind === "json" ? (
        <p className="text-[11px] font-normal leading-6 text-[var(--text-muted)]">
          当前节点根类型：{field.rootType}
        </p>
      ) : null}
      {field.kind !== "json" && field.format ? (
        <p className="text-[11px] font-normal leading-6 text-[var(--text-muted)]">
          建议格式：{field.format}
        </p>
      ) : null}
    </div>
  );
}
