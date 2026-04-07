import type { ArtifactInput } from "@agents-use/shared";

import { SectionCard, SmartJsonValue, readTaskResultPayload } from "../common";

export function TaskResultArtifactView({ artifact }: { artifact: ArtifactInput }) {
  const result = readTaskResultPayload(artifact);

  if (
    artifact.payload.status === "waiting_input" &&
    typeof artifact.payload.message === "string"
  ) {
    return (
      <div className="rounded-[22px] border border-[rgba(255,255,255,0.08)] bg-[rgba(217,119,6,0.12)] px-4 py-4">
        <strong className="block text-base font-semibold text-[var(--text-inverse)]">
          Workflow 正在等待补充输入
        </strong>
        <p className="mt-2 text-sm leading-7 text-[rgba(230,235,238,0.76)]">
          {artifact.payload.message}
        </p>
      </div>
    );
  }

  return (
    <SectionCard title="结果内容" tone="teal">
      <SmartJsonValue value={result} />
    </SectionCard>
  );
}
