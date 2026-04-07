import assert from "node:assert/strict";
import test from "node:test";

import {
  createMastraGateway,
  normalizeAiGatewayError
} from "./mastra-gateway";

test("Mastra Gateway 可对 agent 与 workflow 做统一目标映射", () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111"
  });

  assert.deepEqual(
    gateway.resolveTarget({
      targetType: "agent",
      targetId: "research-assistant"
    }),
    {
      targetType: "agent",
      targetId: "research-assistant",
      path: "agents/research-assistant"
    }
  );
  assert.deepEqual(
    gateway.resolveTarget({
      targetType: "workflow",
      targetId: "weekly/report"
    }),
    {
      targetType: "workflow",
      targetId: "weekly/report",
      path: "workflows/weekly%2Freport"
    }
  );
});

test("Mastra Gateway 连通性探测会透传受控身份与凭证", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: async (input, init) => {
      assert.equal(String(input), "http://127.0.0.1:4111/agents/research");
      assert.equal(getHeaderValue(init?.headers, "x-mastra-user-id"), "user-1");
      assert.equal(getHeaderValue(init?.headers, "x-mastra-user-role"), "admin");
      assert.equal(
        getHeaderValue(init?.headers, "authorization"),
        "Bearer runtime-secret"
      );

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "content-type": "application/json"
        }
      });
    },
    runtimeToken: "runtime-secret",
    timeoutMs: 1_000
  });

  const result = await gateway.checkConnectivity({
    identity: {
      userId: "user-1",
      role: "admin"
    },
    target: {
      targetType: "agent",
      targetId: "research"
    }
  });

  assert.equal(result.runtime.reachable, true);
  assert.equal(result.auth.mode, "user-header+runtime-token");
  assert.equal(result.target.path, "agents/research");
});

test("normalizeAiGatewayError 会把 AbortError 归一化为超时错误", () => {
  const error = new DOMException("The operation was aborted.", "AbortError");
  const normalized = normalizeAiGatewayError(error);

  assert.deepEqual(normalized, {
    code: "RUNTIME_TIMEOUT",
    message: "Mastra runtime connectivity probe timed out.",
    retryable: true
  });
});

test("Mastra Gateway 会把 404 目标探测归一化为目标不存在", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: async (input) => {
      assert.equal(
        String(input),
        "http://127.0.0.1:4111/workflows/missing-workflow"
      );

      return new Response(JSON.stringify({ error: "missing" }), {
        status: 404,
        headers: {
          "content-type": "application/json"
        }
      });
    },
    timeoutMs: 1_000
  });

  await assert.rejects(
    gateway.checkConnectivity({
      identity: {
        userId: "user-404"
      },
      target: {
        targetType: "workflow",
        targetId: "missing-workflow"
      }
    }),
    {
      code: "RUNTIME_TARGET_NOT_FOUND",
      message:
        "Mastra target mapping is valid locally but the runtime target does not exist.",
      retryable: false
    }
  );
});

test("Mastra Gateway 可以读取真实 agents 列表", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: async (input, init) => {
      assert.equal(String(input), "http://127.0.0.1:4111/agents");
      assert.equal(getHeaderValue(init?.headers, "x-mastra-user-id"), "public-agent-plaza");

      return new Response(
        JSON.stringify({
          "research-assistant": {
            name: "Research Assistant",
            description: "帮助生成研究摘要",
            tools: {},
            agents: {},
            workflows: {},
            inputProcessors: [],
            outputProcessors: [],
            provider: "openai",
            status: "published"
          },
          "draft-agent": {
            name: "Draft Agent",
            instructions: ["根据用户输入生成草稿"],
            tools: {},
            agents: {},
            workflows: {},
            inputProcessors: [],
            outputProcessors: [],
            modelList: [
              {
                model: {
                  modelId: "gpt-4.1",
                  provider: "openai",
                  modelVersion: "latest"
                }
              }
            ],
            status: "draft"
          }
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    },
    timeoutMs: 1_000
  });

  const result = await gateway.listAgents({
    identity: {
      userId: "public-agent-plaza"
    }
  });

  assert.deepEqual(result, [
    {
      id: "research-assistant",
      name: "Research Assistant",
      description: "帮助生成研究摘要",
      provider: "openai",
      status: "published"
    },
    {
      id: "draft-agent",
      name: "Draft Agent",
      description: "根据用户输入生成草稿",
      provider: "openai",
      status: "draft"
    }
  ]);
});

test("Mastra Gateway 可以读取 workflow 目录并识别挂起能力", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: async (input) => {
      assert.equal(String(input), "http://127.0.0.1:4111/workflows");

      return new Response(
        JSON.stringify({
          "weather-workflow": {
            name: "Weather Workflow",
            description: "获取天气信息",
            inputSchema: {
              type: "object",
              properties: {
                city: {
                  type: "string"
                }
              }
            },
            outputSchema: {
              type: "object"
            },
            stepGraph: [{ type: "step" }],
            steps: {
              fetchWeather: {
                id: "fetchWeather"
              }
            },
            allSteps: {}
          },
          "himt-test-workflow": {
            name: "HIMT Workflow",
            description: "等待人工输入",
            inputSchema: {
              type: "object"
            },
            outputSchema: {
              type: "object"
            },
            stepGraph: [{ type: "suspend" }],
            steps: {
              waitUser: {
                id: "waitUser",
                suspendSchema: {
                  type: "object"
                },
                resumeSchema: {
                  type: "object"
                }
              }
            },
            allSteps: {}
          }
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    },
    timeoutMs: 1_000
  });

  const result = await gateway.listWorkflows({
    identity: {
      userId: "admin-user"
    }
  });

  assert.deepEqual(result, [
    {
      targetType: "workflow",
      targetId: "weather-workflow",
      runtimeName: "Weather Workflow",
      runtimeDescription: "获取天气信息",
      inputSchema: {
        type: "object",
        properties: {
          city: {
            type: "string"
          }
        }
      },
      outputSchema: {
        type: "object"
      },
      stepGraph: [{ type: "step" }],
      suspendable: false,
      resumable: false,
      source: "mastra"
    },
    {
      targetType: "workflow",
      targetId: "himt-test-workflow",
      runtimeName: "HIMT Workflow",
      runtimeDescription: "等待人工输入",
      inputSchema: {
        type: "object"
      },
      outputSchema: {
        type: "object"
      },
      stepGraph: [{ type: "suspend" }],
      suspendable: true,
      resumable: true,
      source: "mastra"
    }
  ]);
});

test("Mastra Gateway 可以读取单个 workflow 详情", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: async (input) => {
      assert.equal(
        String(input),
        "http://127.0.0.1:4111/workflows/weather-workflow"
      );

      return new Response(
        JSON.stringify({
          name: "Weather Workflow",
          description: "获取天气信息",
          inputSchema: {
            type: "object",
            properties: {
              city: {
                type: "string"
              }
            }
          },
          outputSchema: {
            type: "object"
          },
          stepGraph: [{ type: "step" }],
          steps: {
            fetchWeather: {
              id: "fetchWeather"
            }
          },
          allSteps: {}
        }),
        {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        }
      );
    },
    timeoutMs: 1_000
  });

  const detail = await gateway.getWorkflowDetail({
    identity: {
      userId: "user-1"
    },
    workflowId: "weather-workflow"
  });

  assert.equal(detail.name, "Weather Workflow");
  assert.equal(detail.stepGraph.length, 1);
  assert.deepEqual(detail.steps.fetchWeather, {
    id: "fetchWeather"
  });
});

test("Mastra Gateway 会按 create-run -> stream -> runs 回填 workflow 执行结果", async () => {
  const requests: string[] = [];
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    apiPrefix: "/api",
    fetch: async (input, init) => {
      requests.push(`${init?.method ?? "GET"} ${String(input)}`);

      if (String(input).includes("/create-run?runId=run-123")) {
        assert.equal(getHeaderValue(init?.headers, "content-type"), "application/json");

        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        });
      }

      if (String(input).includes("/stream?runId=run-123")) {
        assert.equal(getHeaderValue(init?.headers, "content-type"), "application/json");
        assert.equal(
          getHeaderValue(init?.headers, "accept"),
          "text/event-stream, application/x-ndjson, application/json"
        );
        assert.match(String(init?.body), /"inputData":\{"city":"Shanghai"\}/);
        assert.match(String(init?.body), /"closeOnSuspend":true/);
        assert.doesNotMatch(String(init?.body), /"perStep":true/);

        return new Response(
          'event: status\ndata: {"type":"status","status":"running"}\n\nevent: done\ndata: [DONE]\n\n',
          {
            status: 200,
            headers: {
              "content-type": "text/event-stream"
            }
          }
        );
      }

      if (String(input).includes("/runs/run-123?fields=result%2Cerror%2Csteps%2Cpayload")) {
        return new Response(
          JSON.stringify({
            result: {
              summary: "需要继续输入"
            },
            steps: {
              waitUser: {
                status: "waiting"
              }
            },
            payload: {
              status: "waiting"
            }
          }),
          {
            status: 200,
            headers: {
              "content-type": "application/json"
            }
          }
        );
      }

      return new Response(JSON.stringify({ error: "unexpected request" }), {
        status: 500,
        headers: {
          "content-type": "application/json"
        }
      });
    },
    timeoutMs: 1_000
  });

  const result = await gateway.executeWorkflow({
    identity: {
      userId: "workflow-user"
    },
    workflowId: "weather-workflow",
    runId: "run-123",
    input: {
      city: "Shanghai"
    }
  });

  assert.deepEqual(requests, [
    "POST http://127.0.0.1:4111/api/workflows/weather-workflow/create-run?runId=run-123",
    "POST http://127.0.0.1:4111/api/workflows/weather-workflow/stream?runId=run-123",
    "GET http://127.0.0.1:4111/api/workflows/weather-workflow/runs/run-123?fields=result%2Cerror%2Csteps%2Cpayload"
  ]);
  assert.equal(result.status, "waiting_input");
  assert.equal(result.rawStatus, "waiting");
  assert.equal(result.summary, "需要继续输入");
});

test("Mastra Gateway workflow stream 超时会返回专用超时错误", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    apiPrefix: "/api",
    fetch: async (input, init) => {
      if (String(input).includes("/create-run?runId=run-timeout")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        });
      }

      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true }
        );
      });
    },
    timeoutMs: 20,
    workflowTimeoutMs: 20
  });

  await assert.rejects(
    gateway.executeWorkflow({
      identity: {
        userId: "workflow-user"
      },
      workflowId: "weather-workflow",
      runId: "run-timeout",
      input: {
        city: "Shanghai"
      }
    }),
    {
      code: "RUNTIME_TIMEOUT",
      message:
        "Mastra runtime workflow stream timed out for http://127.0.0.1:4111/api/workflows/weather-workflow/stream?runId=run-timeout.",
      retryable: true
    }
  );
});

test("Mastra Gateway 会保留 baseUrl 中的路径前缀", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111/api",
    fetch: async (input) => {
      assert.equal(String(input), "http://127.0.0.1:4111/api/agents");

      return new Response(JSON.stringify({}), {
        status: 200,
        headers: {
          "content-type": "application/json"
        }
      });
    },
    timeoutMs: 1_000
  });

  await gateway.listAgents({
    identity: {
      userId: "public-agent-plaza"
    }
  });
});

test("Mastra Gateway 遇到 HTML 响应时返回明确的 Bad Response 错误", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111/api",
    fetch: async () =>
      new Response("<!doctype html><html><body>Mastra UI</body></html>", {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8"
        }
      }),
    timeoutMs: 1_000
  });

  await assert.rejects(
    gateway.listAgents({
      identity: {
        userId: "public-agent-plaza"
      }
    }),
    {
      code: "RUNTIME_BAD_RESPONSE",
      retryable: false
    }
  );
});

test("Mastra Gateway 默认从环境变量读取 Bearer Token", async () => {
  const previousToken = process.env.MASTRA_TOKEN;
  process.env.MASTRA_TOKEN = "env-runtime-secret";

  try {
    const gateway = createMastraGateway({
      baseUrl: "http://127.0.0.1:4111",
      fetch: async (_input, init) => {
        assert.equal(
          getHeaderValue(init?.headers, "authorization"),
          "Bearer env-runtime-secret"
        );

        return new Response(JSON.stringify({}), {
          status: 200,
          headers: {
            "content-type": "application/json"
          }
        });
      },
      timeoutMs: 1_000
    });

    await gateway.listAgents({
      identity: {
        userId: "public-agent-plaza"
      }
    });
  } finally {
    if (previousToken === undefined) {
      delete process.env.MASTRA_TOKEN;
    } else {
      process.env.MASTRA_TOKEN = previousToken;
    }
  }
});

test("Mastra Gateway 会把超时探测归一化为可重试错误", async () => {
  const gateway = createMastraGateway({
    baseUrl: "http://127.0.0.1:4111",
    fetch: (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true }
        );
      }),
    timeoutMs: 20
  });

  await assert.rejects(
    gateway.checkConnectivity({
      identity: {
        userId: "user-timeout"
      },
      target: {
        targetType: "agent",
        targetId: "slow-agent"
      }
    }),
    {
      code: "RUNTIME_TIMEOUT",
      message: "Mastra runtime connectivity probe timed out.",
      retryable: true
    }
  );
});

function getHeaderValue(
  headers: HeadersInit | undefined,
  key: string
): string | undefined {
  if (headers instanceof Headers) {
    return headers.get(key) ?? undefined;
  }

  if (Array.isArray(headers)) {
    const entry = headers.find(([entryKey]) => entryKey.toLowerCase() === key);

    return entry?.[1];
  }

  if (!headers) {
    return undefined;
  }

  const value = headers[key];

  return typeof value === "string" ? value : undefined;
}
