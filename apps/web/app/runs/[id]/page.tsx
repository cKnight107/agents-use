import { notFound } from "next/navigation";

import { loadRunWorkspaceForPage } from "../../../src/runs-server";
import {
  RunWorkspaceErrorScreen,
  RunWorkspaceScreen
} from "../../../src/site-shell";

export const dynamic = "force-dynamic";

export default async function RunPage(props: {
  params: Promise<{
    id: string;
  }>;
}) {
  const { id } = await props.params;
  const pageData = await loadRunWorkspaceForPage(id);

  if (pageData.notFound) {
    notFound();
  }

  if (pageData.workspace === null) {
    return (
      <RunWorkspaceErrorScreen
        runId={id}
        errorMessage={pageData.errorMessage ?? "请求 Product API 失败。"}
      />
    );
  }

  return (
    <RunWorkspaceScreen
      run={pageData.workspace.run}
      agentEntry={pageData.workspace.agentEntry}
      runArtifacts={pageData.workspace.artifacts}
    />
  );
}
