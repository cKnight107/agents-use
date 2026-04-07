import type { AgentEntry, AgentEntryListItem } from "@agents-use/shared";

import {
  AgentEntriesApiError,
  loadAgentEntryDetail,
  loadAgentEntryList
} from "./agent-entries-api";

export type AgentEntryListPageData = {
  entries: AgentEntryListItem[];
  errorMessage: string | null;
};

export type AgentEntryDetailPageData = {
  entry: AgentEntry | null;
  errorMessage: string | null;
  notFound: boolean;
};

export async function loadAgentEntryListForPage(): Promise<AgentEntryListPageData> {
  try {
    const entries = await loadAgentEntryList({
      endpoint: getServerAgentEntriesEndpoint()
    });

    return {
      entries,
      errorMessage: null
    };
  } catch (error) {
    return {
      entries: [],
      errorMessage:
        error instanceof AgentEntriesApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "请求 Product API 失败。"
    };
  }
}

export async function loadAgentEntryDetailForPage(
  key: string
): Promise<AgentEntryDetailPageData> {
  try {
    const entry = await loadAgentEntryDetail({
      key,
      endpoint: `${getServerAgentEntriesEndpoint()}/${encodeURIComponent(key)}`
    });

    return {
      entry,
      errorMessage: null,
      notFound: false
    };
  } catch (error) {
    if (error instanceof AgentEntriesApiError && error.statusCode === 404) {
      return {
        entry: null,
        errorMessage: null,
        notFound: true
      };
    }

    return {
      entry: null,
      errorMessage:
        error instanceof AgentEntriesApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "请求 Product API 失败。",
      notFound: false
    };
  }
}

function getServerAgentEntriesEndpoint() {
  const productApiBaseUrl = (
    process.env.PRODUCT_API_BASE_URL ?? "http://127.0.0.1:3001"
  ).replace(/\/$/u, "");

  return `${productApiBaseUrl}/api/agent-entries`;
}
