import type { ArtifactInput } from "@agents-use/shared";

import { SectionCard, SmartJsonValue } from "../common";

export function GenericArtifactView({ artifact }: { artifact: ArtifactInput }) {
  return (
    <SectionCard title="通用结果卡" tone="amber">
      <SmartJsonValue value={artifact.payload} />
    </SectionCard>
  );
}
