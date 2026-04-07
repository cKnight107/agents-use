import type { RunWorkspacePayload } from "@agents-use/shared";

import { loadRunWorkspace, RunsApiError } from "./runs-api";

export type RunWorkspacePageData = {
  errorMessage: string | null;
  notFound: boolean;
  workspace: RunWorkspacePayload | null;
};

export async function loadRunWorkspaceForPage(
  runId: string
): Promise<RunWorkspacePageData> {
  try {
    const workspace = await loadRunWorkspace({
      runId,
      endpoint: `${getServerRunsEndpoint()}/${encodeURIComponent(runId)}`
    });

    return {
      workspace,
      errorMessage: null,
      notFound: false
    };
  } catch (error) {
    if (error instanceof RunsApiError && error.statusCode === 404) {
      return {
        workspace: null,
        errorMessage: null,
        notFound: true
      };
    }

    return {
      workspace: null,
      errorMessage:
        error instanceof RunsApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "请求 Product API 失败。",
      notFound: false
    };
  }
}

function getServerRunsEndpoint() {
  const productApiBaseUrl = (
    process.env.PRODUCT_API_BASE_URL ?? "http://127.0.0.1:3001"
  ).replace(/\/$/u, "");

  return `${productApiBaseUrl}/api/runs`;
}
