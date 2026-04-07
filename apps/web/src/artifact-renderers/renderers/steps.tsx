import type { ArtifactInput } from "@agents-use/shared";

import { SectionCard, SmartJsonValue } from "../common";

export function StepsArtifactView({ artifact }: { artifact: ArtifactInput }) {
  const steps = artifact.payload.steps;

  if (Array.isArray(steps)) {
    return (
      <div className="grid gap-3">
        {steps.map((step, index) => (
          <SectionCard
            key={`step-${index}`}
            title={`步骤 ${String(index + 1).padStart(2, "0")}`}
            tone="rose"
          >
            <SmartJsonValue value={step} />
          </SectionCard>
        ))}
      </div>
    );
  }

  return (
    <SectionCard title="步骤摘要" tone="rose">
      <SmartJsonValue value={steps} />
    </SectionCard>
  );
}
