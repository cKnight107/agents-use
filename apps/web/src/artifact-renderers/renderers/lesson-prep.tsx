import type { ArtifactInput } from "@agents-use/shared";

import {
  formatKeyLabel,
  formatScalarValue,
  isPlainRecord,
  isScalarValue,
  RendererPill,
  SectionCard,
  SmartJsonValue,
  TeachingMetricCard
} from "../common";
import { TaskResultArtifactView } from "./task-result";

export function LessonPrepArtifactView({ artifact }: { artifact: ArtifactInput }) {
  const result = isPlainRecord(artifact.payload.result) ? artifact.payload.result : null;

  if (result === null) {
    return <TaskResultArtifactView artifact={artifact} />;
  }

  const summaryEntries = Object.entries(result).filter(([, value]) => isScalarValue(value));
  const sections = Object.entries(result).filter(([, value]) => !isScalarValue(value));

  return (
    <>
      <div className="rounded-[22px] bg-[linear-gradient(135deg,rgba(15,143,135,0.22),rgba(255,255,255,0.06))] p-4">
        <div className="flex flex-wrap gap-2">
          <RendererPill tone="teal">教研工作台</RendererPill>
          <RendererPill tone="amber">结构化输出</RendererPill>
        </div>
        <h4 className="mt-3 text-xl font-semibold tracking-[-0.03em] text-[var(--text-inverse)]">
          备课结果按教学卡片展开，而不是直接堆一整块 JSON
        </h4>
        <p className="mt-2 text-sm leading-7 text-[rgba(230,235,238,0.76)]">
          顶部先给出关键结论，复杂字段拆成可阅读的知识点卡、步骤卡和建议卡，底部保留原始结构用于排查。
        </p>
      </div>

      {summaryEntries.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {summaryEntries.map(([key, value]) => (
            <TeachingMetricCard
              key={key}
              label={formatKeyLabel(key)}
              value={formatScalarValue(value)}
            />
          ))}
        </div>
      ) : null}

      {sections.length > 0 ? (
        <div className="grid gap-3">
          {sections.map(([key, value]) => (
            <SectionCard key={key} title={formatKeyLabel(key)} tone="teal">
              <SmartJsonValue value={value} />
            </SectionCard>
          ))}
        </div>
      ) : null}
    </>
  );
}
