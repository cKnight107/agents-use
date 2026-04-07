import { ok } from "../../http/responses";
import { createRouteModule } from "../../http/routes";
import { createHealthService } from "./service";

const healthService = createHealthService({
  service: "@agents-use/api"
});

const healthResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "object",
      additionalProperties: false,
      required: ["service", "startedAt", "status", "timestamp", "uptimeMs", "version"],
      properties: {
        service: { type: "string" },
        startedAt: { type: "string", format: "date-time" },
        status: { type: "string", enum: ["ok"] },
        timestamp: { type: "string", format: "date-time" },
        uptimeMs: { type: "number" },
        version: { type: "string" }
      }
    },
    msg: { type: "string" }
  }
} as const;

export const healthRouteModule = createRouteModule("health", [
  {
    auth: "public",
    method: "GET",
    path: "/health",
    schema: {
      operationId: "getHealth",
      summary: "获取服务健康状态",
      description: "返回 Product API 的最小健康检查结果，不依赖数据库或外部服务。",
      tags: ["health"],
      response: {
        200: healthResponseSchema
      }
    },
    handler() {
      return ok(healthService.getSnapshot());
    }
  },
  {
    auth: "public",
    method: "GET",
    path: "/api/health",
    schema: {
      operationId: "getApiHealth",
      summary: "获取服务健康状态（API 别名）",
      description: "与 /health 返回相同的健康检查结果，作为统一 API 前缀下的别名接口。",
      tags: ["health"],
      response: {
        200: healthResponseSchema
      }
    },
    handler() {
      return ok(healthService.getSnapshot());
    }
  }
]);
