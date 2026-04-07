import {
  runCreateResponseSchema,
  runWorkspaceResponseSchema,
  type RunCreateResult,
  type RunWorkspacePayload
} from "@agents-use/shared";

type FetchResponse = {
  json(): Promise<unknown>;
  status?: number;
};

export type RunsFetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<FetchResponse>;

export class RunsApiError extends Error {
  readonly statusCode?: number;

  constructor(message: string, options: { statusCode?: number } = {}) {
    super(message);
    this.name = "RunsApiError";

    if (options.statusCode !== undefined) {
      this.statusCode = options.statusCode;
    }
  }
}

export async function createRun(input: {
  agentEntryId: string;
  runInput: unknown;
  endpoint?: string;
  fetcher?: RunsFetchLike;
}): Promise<RunCreateResult> {
  const endpoint = input.endpoint ?? "/api/runs";
  const fetcher = input.fetcher ?? fetch;

  let payload: unknown;
  let statusCode: number | undefined;

  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        agentEntryId: input.agentEntryId,
        input: input.runInput
      })
    });

    statusCode = response.status;
    payload = await response.json();
  } catch (error) {
    throw new RunsApiError(error instanceof Error ? error.message : "创建 Run 失败。");
  }

  const parsed = runCreateResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new RunsApiError("Run 创建响应格式无效。", toErrorOptions(statusCode));
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new RunsApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as RunCreateResult;
}

export async function loadRunWorkspace(input: {
  runId: string;
  endpoint?: string;
  fetcher?: RunsFetchLike;
}): Promise<RunWorkspacePayload> {
  const endpoint = input.endpoint ?? `/api/runs/${encodeURIComponent(input.runId)}`;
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
    throw new RunsApiError(error instanceof Error ? error.message : "加载 Run 工作台失败。");
  }

  const parsed = runWorkspaceResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new RunsApiError("Run 工作台响应格式无效。", toErrorOptions(statusCode));
  }

  const response = parsed.data;

  if (response.code !== 0) {
    throw new RunsApiError(response.msg, toErrorOptions(statusCode));
  }

  return response.data as RunWorkspacePayload;
}

function toErrorOptions(statusCode: number | undefined): { statusCode?: number } {
  return statusCode === undefined ? {} : { statusCode };
}
