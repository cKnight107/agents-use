import {
  adminAgentEntryListResponseSchema,
  runtimeWorkflowCatalogResponseSchema,
  runtimeWorkflowDetailResponseSchema,
  type AgentEntry,
  type RuntimeTargetCandidate,
  type RuntimeWorkflowDetail
} from "@agents-use/shared";

type FetchResponse = {
  json(): Promise<unknown>;
  status?: number;
};

export type AdminFetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<FetchResponse>;

export class AdminApiError extends Error {
  readonly statusCode?: number;

  constructor(message: string, options: { statusCode?: number } = {}) {
    super(message);
    this.name = "AdminApiError";

    if (options.statusCode !== undefined) {
      this.statusCode = options.statusCode;
    }
  }
}

export async function loadAdminAgentEntries(input: {
  endpoint?: string;
  fetcher?: AdminFetchLike;
} = {}): Promise<AgentEntry[]> {
  const endpoint = input.endpoint ?? "/api/admin/agent-entries";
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
    throw new AdminApiError(
      error instanceof Error ? error.message : "加载后台 Agent Entry 列表失败。"
    );
  }

  const parsed = adminAgentEntryListResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AdminApiError("后台 Agent Entry 列表响应格式无效。", toErrorOptions(statusCode));
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new AdminApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as AgentEntry[];
}

export async function loadWorkflowTargets(input: {
  endpoint?: string;
  fetcher?: AdminFetchLike;
} = {}): Promise<RuntimeTargetCandidate[]> {
  const endpoint =
    input.endpoint ?? "/api/admin/runtime-targets?targetType=workflow";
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
    throw new AdminApiError(
      error instanceof Error ? error.message : "加载 workflow 目录失败。"
    );
  }

  const parsed = runtimeWorkflowCatalogResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AdminApiError("workflow 目录响应格式无效。", toErrorOptions(statusCode));
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new AdminApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as RuntimeTargetCandidate[];
}

export async function loadWorkflowDetail(input: {
  workflowId: string;
  endpoint?: string;
  fetcher?: AdminFetchLike;
}): Promise<RuntimeWorkflowDetail> {
  const endpoint =
    input.endpoint ??
    `/api/admin/runtime-targets/workflows/${encodeURIComponent(input.workflowId)}`;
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
    throw new AdminApiError(
      error instanceof Error ? error.message : "加载 workflow 详情失败。"
    );
  }

  const parsed = runtimeWorkflowDetailResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new AdminApiError("workflow 详情响应格式无效。", toErrorOptions(statusCode));
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new AdminApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as RuntimeWorkflowDetail;
}

function toErrorOptions(statusCode: number | undefined): { statusCode?: number } {
  return statusCode === undefined ? {} : { statusCode };
}
