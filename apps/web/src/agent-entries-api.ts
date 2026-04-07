import {
  agentEntryDetailResponseSchema,
  agentEntryListResponseSchema,
  type AgentEntry,
  type AgentEntryListItem
} from "@agents-use/shared";

export const agentEntriesEndpoint = "/api/agent-entries";

type FetchResponse = {
  json(): Promise<unknown>;
  status?: number;
};

export type AgentEntriesFetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<FetchResponse>;

export class AgentEntriesApiError extends Error {
  readonly statusCode?: number;

  constructor(message: string, options: { statusCode?: number } = {}) {
    super(message);
    this.name = "AgentEntriesApiError";

    if (options.statusCode !== undefined) {
      this.statusCode = options.statusCode;
    }
  }
}

export async function loadAgentEntryList(input: {
  endpoint?: string;
  fetcher?: AgentEntriesFetchLike;
} = {}): Promise<AgentEntryListItem[]> {
  const endpoint = input.endpoint ?? agentEntriesEndpoint;
  const fetcher = input.fetcher ?? fetch;

  let payload: unknown;

  try {
    const response = await fetcher(endpoint, {
      method: "GET",
      headers: {
        accept: "application/json"
      },
      cache: "no-store"
    });

    payload = await response.json();
  } catch (error) {
    throw new AgentEntriesApiError(
      error instanceof Error ? error.message : "加载 Agent 列表失败。"
    );
  }

  const parsed = agentEntryListResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AgentEntriesApiError("Agent 列表响应格式无效。");
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new AgentEntriesApiError(response.msg);
  }

  return response.data as AgentEntryListItem[];
}

export async function loadAgentEntryDetail(input: {
  key: string;
  endpoint?: string;
  fetcher?: AgentEntriesFetchLike;
}): Promise<AgentEntry> {
  const endpoint = input.endpoint ?? `${agentEntriesEndpoint}/${encodeURIComponent(input.key)}`;
  const fetcher = input.fetcher ?? fetch;

  let payload: unknown;
  let statusCode: number | undefined;

  try {
    const response = await fetcher(endpoint, {
      method: "GET",
      headers: {
        accept: "application/json"
      },
      cache: "no-store"
    });

    statusCode = response.status;
    payload = await response.json();
  } catch (error) {
    throw new AgentEntriesApiError(
      error instanceof Error ? error.message : "加载 Agent 详情失败。"
    );
  }

  const parsed = agentEntryDetailResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AgentEntriesApiError(
      "Agent 详情响应格式无效。",
      toErrorOptions(statusCode)
    );
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new AgentEntriesApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as AgentEntry;
}

function toErrorOptions(statusCode: number | undefined): { statusCode?: number } {
  return statusCode === undefined ? {} : { statusCode };
}
