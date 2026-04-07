import type { ArtifactInput } from "@agents-use/shared";

import {
  formatKeyLabel,
  formatScalarValue,
  isPlainRecord,
  isScalarValue,
  pickFirstString,
  readTaskResultPayload,
  RendererPill,
  SectionCard,
  SmartJsonValue,
  TeachingMetricCard
} from "../common";

export function WeatherArtifactView({ artifact }: { artifact: ArtifactInput }) {
  const result = readTaskResultPayload(artifact);
  const summary = pickFirstString(result, [
    "summary",
    "description",
    "weatherSummary",
    "advice"
  ]);
  const metrics = isPlainRecord(result)
    ? Object.entries(result).filter(
        ([, value]) => isScalarValue(value) && typeof value !== "string"
      )
    : [];

  return (
    <>
      <div className="rounded-[22px] bg-[linear-gradient(135deg,rgba(217,119,6,0.2),rgba(255,255,255,0.04))] p-4">
        <div className="flex flex-wrap gap-2">
          <RendererPill tone="amber">天气工作流</RendererPill>
          <RendererPill tone="teal">摘要优先</RendererPill>
        </div>
        <h4 className="mt-3 text-xl font-semibold tracking-[-0.03em] text-[var(--text-inverse)]">
          先看天气结论，再看结构化细节
        </h4>
        <p className="mt-2 text-sm leading-7 text-[rgba(230,235,238,0.76)]">
          {summary ?? "该结果未提供单独摘要字段，已回退到结构化指标视图。"}
        </p>
      </div>

      {metrics.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {metrics.map(([key, value]) => (
            <TeachingMetricCard
              key={key}
              label={formatKeyLabel(key)}
              value={formatScalarValue(value)}
            />
          ))}
        </div>
      ) : null}

      <SectionCard title="完整结果" tone="amber">
        <SmartJsonValue value={result} />
      </SectionCard>
    </>
  );
}
