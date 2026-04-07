import type { FastifyDynamicSwaggerOptions } from "@fastify/swagger";

export const openApiConfig: FastifyDynamicSwaggerOptions = {
  openapi: {
    info: {
      title: "Agents Use Product API",
      description: "Product API for health checks, product-domain endpoints, and runtime integration.",
      version: "0.1.0"
    },
    servers: [
      {
        url: "http://127.0.0.1:3001",
        description: "Local development server"
      }
    ],
    tags: [
      {
        name: "health",
        description: "Service health and readiness probes."
      },
      {
        name: "agent-entries",
        description: "Agent entry catalog and management endpoints."
      },
      {
        name: "runs",
        description: "Run creation, querying, and streaming endpoints."
      },
      {
        name: "history",
        description: "Historical run summaries and retrieval endpoints."
      },
      {
        name: "admin",
        description: "Administrative APIs."
      }
    ]
  }
};
