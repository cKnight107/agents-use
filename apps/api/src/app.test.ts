import { afterEach, describe, expect, it } from "vitest";

import type { ApiResponse } from "@agents-use/shared";

import { createApiApp } from "./app";
import { createRouteModule } from "./http/routes";
import { productRouteModules } from "./modules";
import { createAdminRouteModule } from "./modules/admin/routes";
import { createAgentEntriesRouteModule } from "./modules/agent-entries/routes";
import { createRuntimeRouteModule } from "./modules/runtime/routes";
import { createRunsRouteModule } from "./modules/runs/routes";

const appInstances: ReturnType<typeof createApiApp>[] = [];

afterEach(async () => {
  await Promise.all(appInstances.splice(0).map((app) => app.close()));
});

describe("createApiApp", () => {
  it("GET /health 返回统一成功结构", async () => {
    const app = registerApp(createApiApp());

    const response = await app.inject({
      method: "GET",
      url: "/health"
    });
    const payload = response.json();
    const data = getSuccessData<{
      service: string;
      status: "ok";
    }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(payload.msg).toBe("ok");
    expect(data.status).toBe("ok");
    expect(data.service).toBe("@agents-use/api");
  });

  it("GET /api/health 作为别名保持可用", async () => {
    const app = registerApp(createApiApp());

    const response = await app.inject({
      method: "GET",
      url: "/api/health"
    });
    const payload = response.json();
    const data = getSuccessData<{ status: "ok" }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(payload.msg).toBe("ok");
    expect(data.status).toBe("ok");
  });

  it("GET /api/agent-entries 默认仅返回 active 列表项", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "agent-entries"),
          createAgentEntriesRouteModule({
            catalog: {
              async listEntries() {
                return [
                  {
                    id: "agent-1",
                    key: "research-copilot",
                    name: "Research Co-pilot",
                    description: "Research helper",
                    category: "研究与策略",
                    status: "active",
                    targetType: "workflow",
                    targetId: "workflow.research.v1",
                    inputSchema: {},
                    artifactSchema: {},
                    detailConfig: {
                      mode: "form"
                    },
                    sortOrder: 20
                  },
                  {
                    id: "agent-2",
                    key: "draft-agent",
                    name: "Draft Agent",
                    description: "Draft helper",
                    category: "后台治理",
                    status: "draft",
                    targetType: "agent",
                    targetId: "agent.draft.v1",
                    inputSchema: {},
                    artifactSchema: {},
                    detailConfig: {
                      mode: "form"
                    },
                    sortOrder: 10
                  },
                  {
                    id: "agent-3",
                    key: "launch-planner",
                    name: "Launch Planner",
                    description: "Launch helper",
                    category: "运营与交付",
                    status: "active",
                    targetType: "agent",
                    targetId: "agent.launch.v1",
                    inputSchema: {},
                    artifactSchema: {},
                    detailConfig: {
                      mode: "form"
                    },
                    sortOrder: 5
                  }
                ];
              },

              async getEntryByKey(key) {
                if (key !== "weather-agent") {
                  return null;
                }

                return {
                  id: "agent-weather",
                  key: "weather-agent",
                  name: "Weather Agent",
                  description: "Weather helper",
                  category: "工具助手",
                  status: "active",
                  targetType: "agent",
                  targetId: "weather-agent",
                  inputSchema: {},
                  artifactSchema: {},
                  detailConfig: {
                    mode: "chat",
                    welcomeMessage: "你好，我可以帮你查询天气。",
                    suggestedPrompts: ["上海今天会下雨吗？"]
                  },
                  sortOrder: 30
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/agent-entries"
    });
    const payload = response.json();
    const data = getSuccessData<
      Array<{
        id: string;
        key: string;
        name: string;
        status: "active";
        sortOrder: number;
        targetId?: string;
      }>
    >(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data).toHaveLength(2);
    expect(data.map((entry) => entry.key)).toEqual(["launch-planner", "research-copilot"]);
    expect(data.every((entry) => entry.status === "active")).toBe(true);
    expect(data.every((entry) => entry.targetId === undefined)).toBe(true);
  });

  it("GET /api/agent-entries/:key 返回可见 Agent 详情和详情模式", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "agent-entries"),
          createAgentEntriesRouteModule({
            catalog: {
              async listEntries() {
                return [];
              },
              async getEntryByKey(key) {
                if (key !== "weather-agent") {
                  return null;
                }

                return {
                  id: "agent-weather",
                  key: "weather-agent",
                  name: "Weather Agent",
                  description: "Weather helper",
                  category: "工具助手",
                  status: "active",
                  targetType: "agent",
                  targetId: "weather-agent",
                  inputSchema: {},
                  artifactSchema: {},
                  detailConfig: {
                    mode: "chat",
                    welcomeMessage: "你好，我可以帮你查询天气。",
                    suggestedPrompts: ["上海今天会下雨吗？"]
                  },
                  sortOrder: 30
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/agent-entries/weather-agent"
    });
    const payload = response.json();
    const data = getSuccessData<{
      key: string;
      detailConfig: { mode: "chat"; suggestedPrompts?: string[] };
    }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data.key).toBe("weather-agent");
    expect(data.detailConfig.mode).toBe("chat");
    expect(data.detailConfig.suggestedPrompts).toContain("上海今天会下雨吗？");
  });

  it("未知路径返回统一错误结构", async () => {
    const app = registerApp(createApiApp());

    const response = await app.inject({
      method: "GET",
      url: "/missing"
    });
    const payload = response.json();

    expect(response.statusCode).toBe(404);
    expect(payload.code).toBe(1);
    expect(payload.msg).toBe("Requested route was not found.");
    expect(payload.data.errorCode).toBe("ROUTE_NOT_FOUND");
    expect(typeof payload.data.details?.requestId).toBe("string");
  });

  it("路由抛错时返回统一内部错误结构", async () => {
    const failingRouteModule = createRouteModule("test-failure", [
      {
        auth: "public",
        method: "GET",
        path: "/api/test-error",
        handler() {
          throw new Error("boom");
        }
      }
    ]);
    const app = registerApp(
      createApiApp({
        routeModules: [...productRouteModules, failingRouteModule]
      })
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/test-error"
    });
    const payload = response.json();

    expect(response.statusCode).toBe(500);
    expect(payload.code).toBe(1);
    expect(payload.msg).toBe("Internal server error.");
    expect(payload.data.errorCode).toBe("INTERNAL_SERVER_ERROR");
    expect(payload.data.details?.cause).toBe("boom");
  });

  it("暴露 OpenAPI JSON 文档", async () => {
    const app = registerApp(createApiApp());

    const response = await app.inject({
      method: "GET",
      url: "/openapi.json"
    });
    const payload = response.json();

    expect(response.statusCode).toBe(200);
    expect(payload.openapi).toBeTypeOf("string");
    expect(payload.info.title).toBe("Agents Use Product API");
    expect(payload.paths["/health"].get.operationId).toBe("getHealth");
    expect(payload.paths["/api/health"].get.operationId).toBe("getApiHealth");
  });

  it("暴露 Swagger UI 文档入口", async () => {
    const app = registerApp(createApiApp());

    const response = await app.inject({
      method: "GET",
      url: "/docs"
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.body).toContain("Swagger UI");
  });

  it("POST /api/runtime/connectivity-check 成功返回最小连通性结果", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "runtime"),
          createRuntimeRouteModule({
            gateway: {
              resolveTarget(target) {
                return {
                  ...target,
                  path: `/api/${target.targetType}s/${target.targetId}`
                };
              },
              async listAgents() {
                return [];
              },
              async listWorkflows() {
                return [];
              },
              async getWorkflowDetail() {
                return {
                  stepGraph: [],
                  steps: {},
                  allSteps: {}
                };
              },
              async getWorkflowRun() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async executeWorkflow() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async checkConnectivity({ identity, target }) {
                return {
                  checkedAt: "2026-04-01T10:00:00.000Z",
                  runtime: {
                    baseUrl: "http://127.0.0.1:4111/",
                    reachable: true,
                    statusCode: 200
                  },
                  auth: {
                    mode: "user-header",
                    forwardedUserId: identity.userId,
                    ...(identity.role === undefined
                      ? {}
                      : { forwardedRole: identity.role }),
                    verified: true
                  },
                  target: {
                    ...target,
                    path: `/api/${target.targetType}s/${target.targetId}`,
                    reachable: true,
                    statusCode: 200
                  }
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/runtime/connectivity-check",
      headers: {
        "x-user-id": "user-1",
        "x-user-role": "admin"
      },
      payload: {
        targetType: "agent",
        targetId: "research"
      }
    });
    const payload = response.json();
    const data = getSuccessData<{
      auth: { forwardedUserId: string; verified: true };
      target: { path: string };
    }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data.auth.forwardedUserId).toBe("user-1");
    expect(data.auth.verified).toBe(true);
    expect(data.target.path).toBe("/api/agents/research");
  });

  it("POST /api/runtime/connectivity-check 在鉴权失败时返回标准化错误", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "runtime"),
          createRuntimeRouteModule({
            gateway: {
              resolveTarget(target) {
                return {
                  ...target,
                  path: `/api/${target.targetType}s/${target.targetId}`
                };
              },
              async listAgents() {
                return [];
              },
              async listWorkflows() {
                return [];
              },
              async getWorkflowDetail() {
                return {
                  stepGraph: [],
                  steps: {},
                  allSteps: {}
                };
              },
              async getWorkflowRun() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async executeWorkflow() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async checkConnectivity() {
                throw {
                  code: "RUNTIME_UNAUTHORIZED",
                  message: "Mastra runtime rejected the controlled identity or credential.",
                  retryable: false
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/runtime/connectivity-check",
      headers: {
        "x-user-id": "user-1"
      },
      payload: {
        targetType: "workflow",
        targetId: "weekly-report"
      }
    });
    const payload = response.json();

    expect(response.statusCode).toBe(401);
    expect(payload.code).toBe(1);
    expect(payload.msg).toBe(
      "Mastra runtime rejected the controlled identity or credential."
    );
    expect(payload.data.errorCode).toBe("RUNTIME_UNAUTHORIZED");
    expect(payload.data.details?.retryable).toBe(false);
  });

  it("POST /api/runtime/connectivity-check 未带头时使用默认开发身份", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "runtime"),
          createRuntimeRouteModule({
            gateway: {
              resolveTarget(target) {
                return {
                  ...target,
                  path: `/api/${target.targetType}s/${target.targetId}`
                };
              },
              async listAgents() {
                return [];
              },
              async listWorkflows() {
                return [];
              },
              async getWorkflowDetail() {
                return {
                  stepGraph: [],
                  steps: {},
                  allSteps: {}
                };
              },
              async getWorkflowRun() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async executeWorkflow() {
                return {
                  workflowId: "workflow",
                  runId: "run",
                  rawStatus: "completed",
                  status: "completed",
                  result: null,
                  error: null,
                  steps: null,
                  payload: null,
                  summary: "运行已完成。",
                  errorMessage: null
                };
              },
              async checkConnectivity({ identity, target }) {
                return {
                  checkedAt: "2026-04-01T10:00:00.000Z",
                  runtime: {
                    baseUrl: "http://127.0.0.1:4111/",
                    reachable: true,
                    statusCode: 200
                  },
                  auth: {
                    mode: "user-header",
                    forwardedUserId: identity.userId,
                    ...(identity.role === undefined
                      ? {}
                      : { forwardedRole: identity.role }),
                    verified: true
                  },
                  target: {
                    ...target,
                    path: `/api/${target.targetType}s/${target.targetId}`,
                    reachable: true,
                    statusCode: 200
                  }
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/runtime/connectivity-check",
      payload: {
        targetType: "agent",
        targetId: "research"
      }
    });
    const payload = response.json();
    const data = getSuccessData<{
      auth: { forwardedUserId: string; forwardedRole?: string; verified: true };
    }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data.auth.forwardedUserId).toBe("local-dev-user");
    expect(data.auth.forwardedRole).toBe("admin");
  });

  it("GET /api/admin/runtime-targets 返回 workflow 目录候选列表", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "admin"),
          createAdminRouteModule({
            catalog: {
              async listAgentEntries() {
                return [];
              },
              async listWorkflowTargets() {
                return [
                  {
                    targetType: "workflow",
                    targetId: "weather-workflow",
                    runtimeName: "Weather Workflow",
                    runtimeDescription: "获取天气信息",
                    stepGraph: [{ type: "step" }],
                    suspendable: false,
                    resumable: false,
                    source: "mastra"
                  }
                ];
              },
              async getWorkflowDetail() {
                return {
                  stepGraph: [],
                  steps: {},
                  allSteps: {}
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/admin/runtime-targets?targetType=workflow",
      headers: {
        "x-user-id": "admin-1",
        "x-user-role": "admin"
      }
    });
    const payload = response.json();
    const data = getSuccessData<
      Array<{ targetId: string; suspendable: boolean; source: "mastra" }>
    >(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data).toEqual([
      expect.objectContaining({
        targetId: "weather-workflow",
        suspendable: false,
        source: "mastra"
      })
    ]);
  });

  it("POST /api/runs 返回 workflow Run 创建结果", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "runs"),
          createRunsRouteModule({
            service: {
              async createRun() {
                return {
                  runId: "run-123",
                  status: "completed",
                  redirectPath: "/runs/run-123"
                };
              },
              async getRunWorkspace() {
                return null;
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "POST",
      url: "/api/runs",
      payload: {
        agentEntryId: "entry-1",
        input: {
          city: "Shanghai"
        }
      }
    });
    const payload = response.json();
    const data = getSuccessData<{ runId: string; status: string; redirectPath: string }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data.runId).toBe("run-123");
    expect(data.status).toBe("completed");
    expect(data.redirectPath).toBe("/runs/run-123");
  });

  it("GET /api/runs/:id 返回工作台数据", async () => {
    const app = registerApp(
      createApiApp({
        routeModules: [
          ...productRouteModules.filter((module) => module.name !== "runs"),
          createRunsRouteModule({
            service: {
              async createRun() {
                return {
                  runId: "run-123",
                  status: "completed"
                };
              },
              async getRunWorkspace() {
                return {
                  run: {
                    id: "run-123",
                    agentEntryId: "entry-1",
                    userId: "user-1",
                    status: "completed",
                    summary: "运行已完成",
                    resultText: "{\"summary\":\"ok\"}",
                    mastraThreadId: null,
                    mastraRunId: "run-123",
                    startedAt: "2026-04-02T10:00:00.000Z",
                    completedAt: "2026-04-02T10:01:00.000Z",
                    errorCode: null
                  },
                  agentEntry: {
                    id: "entry-1",
                    key: "workflow-weather",
                    name: "天气工作流",
                    description: "获取天气摘要",
                    category: "工具助手",
                    status: "active",
                    targetType: "workflow",
                    targetId: "weather-workflow",
                    inputSchema: {
                      type: "object"
                    },
                    artifactSchema: {},
                    detailConfig: {
                      mode: "form"
                    },
                    sortOrder: 10
                  },
                  artifacts: [
                    {
                      id: "artifact-1",
                      runId: "run-123",
                      kind: "task-result",
                      title: "Workflow 结果",
                      payload: {
                        summary: "ok"
                      },
                      order: 0
                    }
                  ]
                };
              }
            }
          })
        ]
      })
    );

    const response = await app.inject({
      method: "GET",
      url: "/api/runs/run-123"
    });
    const payload = response.json();
    const data = getSuccessData<{
      run: { id: string; status: string };
      artifacts: Array<{ kind: string }>;
    }>(payload);

    expect(response.statusCode).toBe(200);
    expect(payload.code).toBe(0);
    expect(data.run.id).toBe("run-123");
    expect(data.run.status).toBe("completed");
    expect(data.artifacts[0]?.kind).toBe("task-result");
  });

  it("POST /api/runtime/chat-session 返回前端直连 Runtime 的受控会话描述", async () => {
    const previousSecret = process.env.MASTRA_JWT_SECRET;
    process.env.MASTRA_JWT_SECRET = "test-runtime-secret";

    try {
      const app = registerApp(createApiApp());

      const response = await app.inject({
        method: "POST",
        url: "/api/runtime/chat-session",
        payload: {
          agentId: "weather-agent"
        }
      });
      const payload = response.json();
      const data = getSuccessData<{
        authMode: "jwt";
        resourceId: string;
        agentId: string;
        streamPath: string;
        generatePath: string;
        createThreadPath: string;
        accessToken: string;
      }>(payload);

      expect(response.statusCode).toBe(200);
      expect(payload.code).toBe(0);
      expect(data.authMode).toBe("jwt");
      expect(data.resourceId).toBe("local-dev-user");
      expect(data.agentId).toBe("weather-agent");
      expect(data.streamPath).toBe("/api/agents/weather-agent/stream");
      expect(data.generatePath).toBe("/api/agents/weather-agent/generate");
      expect(data.createThreadPath).toBe("/api/memory/threads?agentId=weather-agent");
      expect(data.accessToken.split(".")).toHaveLength(3);
    } finally {
      if (previousSecret === undefined) {
        delete process.env.MASTRA_JWT_SECRET;
      } else {
        process.env.MASTRA_JWT_SECRET = previousSecret;
      }
    }
  });
});

function registerApp(app: ReturnType<typeof createApiApp>) {
  appInstances.push(app);
  return app;
}

function getSuccessData<T>(response: ApiResponse<unknown>): T {
  if (response.code !== 0) {
    throw new Error(`Expected success response, received ${response.code}`);
  }

  return response.data as T;
}
