import type { ArtifactInput } from "@agents-use/shared";

import {
  ArtifactFrame,
  type ArtifactRendererComponent,
  type ArtifactRendererContext,
  type ArtifactRendererKey,
  type ArtifactWorkspaceProps,
  RendererPill,
  isPlainRecord,
  pickFirstString,
  readTaskResultPayload
} from "./common";
import { GenericArtifactView } from "./renderers/generic";
import { LessonPrepArtifactView } from "./renderers/lesson-prep";
import { StepsArtifactView } from "./renderers/steps";
import { TaskResultArtifactView } from "./renderers/task-result";
import { WeatherArtifactView } from "./renderers/weather";

type RegisteredArtifactRenderer = {
  key: ArtifactRendererKey;
  label: string;
  tone: "amber" | "rose" | "teal";
  component: ArtifactRendererComponent;
  matches: (context: Pick<ArtifactRendererContext, "agentEntry" | "artifact">) => boolean;
};

const artifactRendererRegistry: RegisteredArtifactRenderer[] = [
  {
    key: "lesson-prep-result",
    label: "专属渲染",
    tone: "teal",
    component: LessonPrepArtifactView,
    matches(context) {
      return (
        context.agentEntry.targetType === "workflow" &&
        context.agentEntry.key === "lesson-prep" &&
        context.artifact.kind === "task-result" &&
        isPlainRecord(context.artifact.payload.result)
      );
    }
  },
  {
    key: "weather-result",
    label: "天气视图",
    tone: "amber",
    component: WeatherArtifactView,
    matches(context) {
      return (
        context.agentEntry.targetType === "workflow" &&
        context.agentEntry.key === "workflow-weather" &&
        context.artifact.kind === "task-result"
      );
    }
  },
  {
    key: "steps",
    label: "步骤轨迹",
    tone: "rose",
    component: StepsArtifactView,
    matches(context) {
      return context.artifact.kind === "steps";
    }
  },
  {
    key: "task-result",
    label: "通用结果",
    tone: "teal",
    component: TaskResultArtifactView,
    matches(context) {
      return context.artifact.kind === "task-result";
    }
  },
  {
    key: "generic",
    label: "JSON 兜底",
    tone: "amber",
    component: GenericArtifactView,
    matches() {
      return true;
    }
  }
];

export function ArtifactWorkspace(props: ArtifactWorkspaceProps) {
  if (props.artifacts.length === 0) {
    return (
      <section className="grid gap-3">
        <ArtifactFrame
          artifact={buildEmptyArtifact(props.run.id)}
          rendererLabel="等待结果"
          rendererTone="amber"
        >
          <div className="rounded-[22px] border border-dashed border-[rgba(255,255,255,0.14)] bg-white/5 px-4 py-5">
            <strong className="block text-base font-semibold text-[var(--text-inverse)]">
              当前运行还没有回填 Artifact
            </strong>
            <p className="mt-2 text-sm leading-7 text-[rgba(230,235,238,0.72)]">
              保持当前工作台结构不变。后续无论是标准 JSON、步骤轨迹还是 workflow
              专属结果，都通过同一注册表挑选合适的展示器。
            </p>
          </div>
        </ArtifactFrame>
      </section>
    );
  }

  return (
    <section className="grid gap-3">
      <WorkspaceSummaryCard {...props} />
      {props.artifacts.map((artifact) => (
        <ArtifactRendererCard
          key={artifact.id}
          agentEntry={props.agentEntry}
          artifact={artifact}
          run={props.run}
        />
      ))}
    </section>
  );
}

export function resolveArtifactRendererKey(
  context: Pick<ArtifactRendererContext, "agentEntry" | "artifact">
): ArtifactRendererKey {
  return findArtifactRenderer(context).key;
}

function ArtifactRendererCard(context: ArtifactRendererContext) {
  const renderer = findArtifactRenderer(context);
  const Renderer = renderer.component;

  return (
    <ArtifactFrame
      artifact={context.artifact}
      rendererLabel={renderer.label}
      rendererTone={renderer.tone}
    >
      <Renderer artifact={context.artifact} />
    </ArtifactFrame>
  );
}

function findArtifactRenderer(
  context: Pick<ArtifactRendererContext, "agentEntry" | "artifact">
) {
  return artifactRendererRegistry.find((renderer) => renderer.matches(context))!;
}

function WorkspaceSummaryCard(props: ArtifactWorkspaceProps) {
  const taskResultArtifact = props.artifacts.find((artifact) => artifact.kind === "task-result");
  const stepsArtifact = props.artifacts.find((artifact) => artifact.kind === "steps");
  const summary =
    (taskResultArtifact
      ? pickFirstString(taskResultArtifact.payload, ["summary", "message"])
      : null) ??
    props.run.summary ??
    "当前运行已生成通用结果工作区，可继续查看结构化结果、步骤轨迹和原始 JSON。";
  const resultValue = taskResultArtifact ? readTaskResultPayload(taskResultArtifact) : null;
  const metrics = [
    {
      label: "运行状态",
      value: props.run.status
    },
    {
      label: "结果节点",
      value: describeResultShape(resultValue)
    },
    {
      label: "步骤数量",
      value: String(readStepCount(stepsArtifact?.payload.steps))
    }
  ];

  return (
    <article className="rounded-[26px] border border-[rgba(255,255,255,0.08)] bg-[linear-gradient(135deg,rgba(15,143,135,0.14),rgba(9,15,20,0.24))] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <strong className="block text-lg font-semibold text-[var(--text-inverse)]">
            结果摘要
          </strong>
          <p className="mt-2 text-sm leading-7 text-[rgba(230,235,238,0.78)]">
            {summary}
          </p>
        </div>
        <RendererPill tone={props.run.status === "completed" ? "teal" : "amber"}>
          {props.run.status}
        </RendererPill>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.05)] p-4"
          >
            <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[rgba(230,235,238,0.58)]">
              {metric.label}
            </span>
            <strong className="mt-3 block text-base font-semibold text-[var(--text-inverse)]">
              {metric.value}
            </strong>
          </div>
        ))}
      </div>
    </article>
  );
}

function describeResultShape(value: unknown) {
  if (value === null || value === undefined) {
    return "无";
  }

  if (Array.isArray(value)) {
    return `数组(${value.length})`;
  }

  if (isPlainRecord(value)) {
    return `对象(${Object.keys(value).length})`;
  }

  return typeof value;
}

function readStepCount(value: unknown) {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (isPlainRecord(value)) {
    return Object.keys(value).length;
  }

  return 0;
}

function buildEmptyArtifact(runId: string): ArtifactInput {
  return {
    id: "empty",
    kind: "task-result",
    order: 0,
    payload: {},
    runId,
    title: "尚未生成结构化结果"
  };
}
