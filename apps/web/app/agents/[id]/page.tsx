import { notFound } from "next/navigation";

import { loadAgentEntryDetailForPage } from "../../../src/agent-entries-server";
import {
  AgentDetailErrorScreen,
  AgentDetailScreen
} from "../../../src/site-shell";

export const dynamic = "force-dynamic";

export default async function AgentDetailPage(props: {
  params: Promise<{
    id: string;
  }>;
}) {
  const { id } = await props.params;
  const pageData = await loadAgentEntryDetailForPage(id);

  if (pageData.notFound) {
    notFound();
  }

  if (pageData.entry === null) {
    return (
      <AgentDetailErrorScreen
        agentKey={id}
        errorMessage={pageData.errorMessage ?? "请求 Product API 失败。"}
      />
    );
  }

  return <AgentDetailScreen entry={pageData.entry} />;
}
