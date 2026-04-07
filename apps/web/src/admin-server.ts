import type { AgentEntry, RuntimeTargetCandidate } from "@agents-use/shared";

import {
  AdminApiError,
  loadAdminAgentEntries,
  loadWorkflowTargets
} from "./admin-api";

export type AdminPageData = {
  agentEntries: AgentEntry[];
  errorMessage: string | null;
  workflowTargets: RuntimeTargetCandidate[];
};

export async function loadAdminPageData(): Promise<AdminPageData> {
  try {
    const [agentEntries, workflowTargets] = await Promise.all([
      loadAdminAgentEntries({
        endpoint: `${getServerProductApiBaseUrl()}/api/admin/agent-entries`,
        fetcher: buildServerFetch()
      }),
      loadWorkflowTargets({
        endpoint: `${getServerProductApiBaseUrl()}/api/admin/runtime-targets?targetType=workflow`,
        fetcher: buildServerFetch()
      })
    ]);

    return {
      agentEntries,
      workflowTargets,
      errorMessage: null
    };
  } catch (error) {
    return {
      agentEntries: [],
      workflowTargets: [],
      errorMessage:
        error instanceof AdminApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "请求 Product API 失败。"
    };
  }
}

function buildServerFetch() {
  return async (input: RequestInfo | URL, init?: RequestInit) =>
    fetch(input, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        "x-user-id": process.env.ADMIN_PAGE_RUNTIME_USER_ID ?? "admin-page-user",
        "x-user-role": "admin"
      }
    });
}

function getServerProductApiBaseUrl() {
  return (process.env.PRODUCT_API_BASE_URL ?? "http://127.0.0.1:3001").replace(
    /\/$/u,
    ""
  );
}
