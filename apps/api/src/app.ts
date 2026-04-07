import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import fastify, { type FastifyInstance } from "fastify";

import "./load-env";

import { productRouteModules } from "./modules";
import { attachAuthContext } from "./http/auth-placeholder";
import { HttpError, normalizeErrorResponse } from "./http/errors";
import { openApiConfig } from "./http/openapi";
import type { RouteModule } from "./http/routes";

export type ApiAppOptions = {
  routeModules?: readonly RouteModule[];
};

export type ApiApp = FastifyInstance;

export function createApiApp(options: ApiAppOptions = {}): ApiApp {
  const app = fastify({
    logger: false
  });
  const routeModules = options.routeModules ?? productRouteModules;

  void app.register(swagger, openApiConfig);

  app.addHook("onRequest", async (request) => {
    attachAuthContext(request);
  });

  app.setNotFoundHandler((request, reply) => {
    const normalizedError = normalizeErrorResponse(
      new HttpError({
        code: "ROUTE_NOT_FOUND",
        message: "Requested route was not found.",
        statusCode: 404,
        details: {
          method: request.method,
          pathname: request.url
        }
      }),
      request.id
    );

    return reply.code(normalizedError.statusCode).send(normalizedError.body);
  });

  app.setErrorHandler((error, request, reply) => {
    const normalizedError = normalizeErrorResponse(error, request.id);

    return reply.code(normalizedError.statusCode).send(normalizedError.body);
  });

  for (const routeModule of routeModules) {
    app.register(routeModule.plugin);
  }

  app.get("/openapi.json", {
    schema: {
      hide: true
    }
  }, async () => {
    return app.swagger();
  });

  void app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: {
      docExpansion: "list"
    }
  });

  return app;
}
