import {
  runtimeChatSessionResponseSchema,
  runtimeChatSessionSchema,
  type RuntimeChatSession
} from "@agents-use/shared";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(
  request: Request,
  props: {
    params: Promise<{
      agentId: string;
    }>;
  }
) {
  try {
    const { agentId } = await props.params;
    const session = await requestRuntimeChatSession(agentId, request.headers);
    const upstreamResponse = await fetch(buildMastraChatUrl(session.runtimeBaseUrl, agentId), {
      method: "POST",
      headers: buildMastraChatHeaders(session.accessToken, request.headers),
      body: await request.text()
    });

    if (!upstreamResponse.ok || !upstreamResponse.body) {
      return buildFailureResponse(upstreamResponse);
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: copyProxyHeaders(upstreamResponse.headers)
    });
  } catch (error) {
    return buildRouteErrorResponse(error);
  }
}

async function requestRuntimeChatSession(agentId: string, requestHeaders: Headers) {
  let response: Response;

  try {
    response = await fetch(`${getProductApiBaseUrl()}/api/runtime/chat-session`, {
      method: "POST",
      headers: buildProductApiHeaders(requestHeaders),
      body: JSON.stringify({
        agentId
      })
    });
  } catch (error) {
    throw new RouteProxyError(
      error instanceof Error ? error.message : "请求 Product API 失败。",
      502
    );
  }

  const payload = await response.json().catch(() => null);
  const parsed = runtimeChatSessionResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new RouteProxyError("Runtime 会话响应格式无效。", response.status || 502);
  }

  if (parsed.data.code !== 0) {
    throw new RouteProxyError(parsed.data.msg, normalizeErrorStatusCode(response.status));
  }

  return runtimeChatSessionSchema.parse(parsed.data.data);
}

function buildMastraChatUrl(runtimeBaseUrl: string, agentId: string) {
  return `${runtimeBaseUrl.replace(/\/$/u, "")}/chat/${encodeURIComponent(agentId)}`;
}

function buildMastraChatHeaders(accessToken: string, requestHeaders: Headers) {
  const headers = new Headers();
  headers.set("accept", requestHeaders.get("accept") ?? "text/event-stream");
  headers.set(
    "content-type",
    requestHeaders.get("content-type") ?? "application/json; charset=utf-8"
  );
  headers.set("authorization", `Bearer ${accessToken}`);

  return headers;
}

function buildProductApiHeaders(requestHeaders: Headers) {
  const headers = new Headers();
  headers.set("accept", "application/json");
  headers.set("content-type", "application/json");

  for (const name of ["authorization", "cookie", "x-user-id", "x-user-role"]) {
    const value = requestHeaders.get(name);

    if (value) {
      headers.set(name, value);
    }
  }

  return headers;
}

function copyProxyHeaders(upstreamHeaders: Headers) {
  const headers = new Headers();

  for (const [name, value] of upstreamHeaders.entries()) {
    const lowerName = name.toLowerCase();

    if (["connection", "content-length", "keep-alive", "transfer-encoding"].includes(lowerName)) {
      continue;
    }

    headers.set(name, value);
  }

  return headers;
}

async function buildFailureResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "text/plain; charset=utf-8";
  const body = await response.text();

  return new Response(body || `Mastra chatRoute 返回 HTTP ${response.status}`, {
    status: response.status,
    headers: {
      "content-type": contentType
    }
  });
}

function getProductApiBaseUrl() {
  return (process.env.PRODUCT_API_BASE_URL ?? "http://127.0.0.1:3001").replace(
    /\/$/u,
    ""
  );
}

function buildRouteErrorResponse(error: unknown) {
  const routeError =
    error instanceof RouteProxyError
      ? error
      : new RouteProxyError(
          error instanceof Error ? error.message : "聊天代理请求失败。",
          500
        );

  return new Response(routeError.message, {
    status: routeError.statusCode,
    headers: {
      "content-type": "text/plain; charset=utf-8"
    }
  });
}

function normalizeErrorStatusCode(statusCode: number) {
  if (statusCode >= 400 && statusCode <= 599) {
    return statusCode;
  }

  return 502;
}

class RouteProxyError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "RouteProxyError";
    this.statusCode = statusCode;
  }
}

export const __routeInternals = {
  buildMastraChatUrl,
  buildMastraChatHeaders,
  buildProductApiHeaders,
  copyProxyHeaders
};
