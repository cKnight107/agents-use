import type { ApiResponse } from "@agents-use/shared";
import type {
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
  FastifySchema,
  HTTPMethods
} from "fastify";

import type { AuthContext } from "./auth-placeholder";
import { HttpError } from "./errors";

export type HttpMethod = Extract<HTTPMethods, "DELETE" | "GET" | "PATCH" | "POST" | "PUT">;

export type RouteResponse = {
  statusCode: number;
  body: ApiResponse<unknown>;
};

export type RouteParams = Record<string, string>;

export type RouteContext = {
  auth: AuthContext;
  params: RouteParams;
  readJsonBody: <T>() => Promise<T>;
  reply: FastifyReply;
  request: FastifyRequest;
  requestId: string;
  url: URL;
};

export type RouteHandler = (
  context: RouteContext
) => Promise<RouteResponse> | RouteResponse;

export type RouteDefinition = {
  auth: "optional" | "public" | "required";
  handler: RouteHandler;
  method: HttpMethod;
  module: string;
  path: string;
  schema?: FastifySchema;
};

export type RouteModule = {
  name: string;
  plugin: FastifyPluginAsync;
  routes: readonly RouteDefinition[];
};

export function createRouteModule(
  name: string,
  routes: readonly Omit<RouteDefinition, "module">[]
): RouteModule {
  const normalizedRoutes = routes.map((route) => ({
    ...route,
    module: name
  }));

  return {
    name,
    plugin: async (app) => {
      for (const route of normalizedRoutes) {
        const routeOptions = {
          method: route.method,
          url: route.path,
          handler: async (request: FastifyRequest, reply: FastifyReply) => {
            assertAuth(route, request.auth);

            const routeResponse = await route.handler({
              auth: request.auth,
              params: normalizeParams(request.params),
              readJsonBody: async <T>() => (request.body ?? {}) as T,
              reply,
              request,
              requestId: request.id,
              url: new URL(request.url, `http://${request.headers.host ?? "127.0.0.1"}`)
            });

            return reply.code(routeResponse.statusCode).send(routeResponse.body);
          }
        };

        if (route.schema !== undefined) {
          app.route({
            ...routeOptions,
            schema: route.schema
          });
          continue;
        }

        app.route(routeOptions);
      }
    },
    routes: normalizedRoutes
  };
}

export function assertAuth(route: RouteDefinition, auth: AuthContext): void {
  if (route.auth === "required" && !auth.isAuthenticated) {
    throw new HttpError({
      code: "UNAUTHORIZED",
      message: "Authentication is required for this route.",
      statusCode: 401
    });
  }
}

function normalizeParams(params: unknown): RouteParams {
  if (!params || typeof params !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  );
}
