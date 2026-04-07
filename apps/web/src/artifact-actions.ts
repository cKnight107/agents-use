import {
  artifactActionProtocolVersion,
  type ApiResponse,
  type ArtifactActionRequest,
  type ArtifactActionResult,
  type RunArtifactActionRequest
} from "@agents-use/shared";

export type ArtifactActionTransport = (
  runId: string,
  request: RunArtifactActionRequest
) => Promise<ApiResponse<ArtifactActionResult>> | ApiResponse<ArtifactActionResult>;

export type SubmitArtifactActionInput = ArtifactActionRequest & {
  idempotencyKey?: string;
};

export type ArtifactActionClientOptions = {
  transport: ArtifactActionTransport;
  userId: string;
  source?: string;
  now?: () => Date;
};

export type ArtifactActionClient = {
  buildRequest: (input: SubmitArtifactActionInput) => RunArtifactActionRequest;
  submitArtifactAction: (
    runId: string,
    input: SubmitArtifactActionInput
  ) => Promise<ApiResponse<ArtifactActionResult>>;
};

export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
  }
) => Promise<{
  json: () => Promise<unknown>;
}>;

export function createArtifactActionClient(
  options: ArtifactActionClientOptions
): ArtifactActionClient {
  const inFlightRequests = new Map<
    string,
    Promise<ApiResponse<ArtifactActionResult>>
  >();

  const now = options.now ?? (() => new Date());

  function buildRequest(input: SubmitArtifactActionInput): RunArtifactActionRequest {
    const request: RunArtifactActionRequest = {
      protocolVersion: artifactActionProtocolVersion,
      artifactId: input.artifactId,
      action: input.action,
      payload: input.payload,
      origin: {
        channel: "artifact",
        source: options.source ?? "web-artifact",
        submittedAt: now().toISOString(),
        userId: options.userId
      }
    };

    if (input.idempotencyKey !== undefined) {
      request.idempotencyKey = input.idempotencyKey;
    }

    return request;
  }

  async function submitArtifactAction(
    runId: string,
    input: SubmitArtifactActionInput
  ): Promise<ApiResponse<ArtifactActionResult>> {
    const request = buildRequest(input);
    const dedupeKey = buildInFlightKey(runId, request);
    const existingRequest = inFlightRequests.get(dedupeKey);

    if (existingRequest) {
      return existingRequest;
    }

    const pendingRequest = Promise.resolve(options.transport(runId, request)).finally(
      () => {
        inFlightRequests.delete(dedupeKey);
      }
    );

    inFlightRequests.set(dedupeKey, pendingRequest);

    return pendingRequest;
  }

  return {
    buildRequest,
    submitArtifactAction
  };
}

export function buildRunArtifactActionEndpoint(runId: string): string {
  return `/api/runs/${encodeURIComponent(runId)}/actions`;
}

export function createHttpArtifactActionTransport(
  fetchLike: FetchLike
): ArtifactActionTransport {
  return async (runId, request) => {
    const response = await fetchLike(buildRunArtifactActionEndpoint(runId), {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(request)
    });

    return (await response.json()) as ApiResponse<ArtifactActionResult>;
  };
}

function buildInFlightKey(
  runId: string,
  request: RunArtifactActionRequest
): string {
  const payloadKey =
    request.idempotencyKey ??
    stableSerialize({
      artifactId: request.artifactId,
      action: request.action,
      payload: request.payload
    });

  return `${runId}:${payloadKey}`;
}

function stableSerialize(value: unknown): string {
  if (value === null) {
    return "null";
  }

  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "number":
    case "boolean":
      return String(value);
    case "undefined":
      return "undefined";
    case "object":
      if (Array.isArray(value)) {
        return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
      }

      return `{${Object.keys(value as Record<string, unknown>)
        .sort()
        .map(
          (key) =>
            `${JSON.stringify(key)}:${stableSerialize(
              (value as Record<string, unknown>)[key]
            )}`
        )
        .join(",")}}`;
    default:
      return JSON.stringify(String(value));
  }
}
