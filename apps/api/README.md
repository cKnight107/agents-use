# apps/api

该目录现在承载 `P0-05 后端应用壳与基础接口规范` 的最小可运行实现，职责如下：

- 暴露健康检查与产品域 API
- 承接 Agent Entry、Run、History、Admin 等模块
- 作为产品域与 Mastra Runtime 的受控边界

当前目录的后端壳包含：

- `src/server.ts` 启动入口，可直接启动 Fastify 服务
- `src/app.ts` 应用装配层，负责 Fastify 实例装配、路由注册与错误收口
- `src/http/*` 统一错误、响应、路由与鉴权占位能力
- `src/modules/*` 面向后续 `agent-entries`、`runs`、`history`、`admin` 扩展的模块边界
- `GET /health` 与 `GET /api/health` 双健康检查入口
- `GET /openapi.json` 与 `GET /docs` OpenAPI / Swagger 文档入口
- `GET /api/agent-entries` Agent 广场列表接口，通过 Mastra `GET /agents` 同步并默认仅返回 `active` 项

此外，当前已补充 `P2-02 Artifact Action 交互通道` 的最小 API 适配层，包含：

- `POST /api/runs/:id/actions` 的路由元数据
- Run 归属、Artifact 归属和动作白名单校验
- payload 校验、标准错误返回与幂等键缓存
- 可替换的 handler 分发接口，以及内存版实现 `createInMemoryArtifactActionApi`

同时，当前已补充 `P0-07 Mastra 接入封装与连通性验证` 的最小实现，包含：

- `packages/ai-sdk` 中的统一 Mastra Gateway
- `POST /api/runtime/connectivity-check` 连通性验证接口
- `agent/workflow` 目标映射、受控身份透传与标准化 Runtime 错误收口

当前 `P1-01 Agent 广场列表页` 的后端链路为：

- Product API 通过 `@agents-use/ai-sdk` 调用 Mastra Runtime 的 `GET /agents`
- 结果映射为产品域 `agent_entries`
- 通过 Prisma upsert 写入 PostgreSQL
- 对前端只返回可见的 `active` 列表项

相关环境变量：

- `DATABASE_URL`: PostgreSQL 连接串
- `MASTRA_RUNTIME_BASE_URL`: Mastra Runtime 基础地址，默认 `http://127.0.0.1:4111`
- `MASTRA_JWT_SECRET`: 前端聊天会话签发 JWT 所需密钥，未配置时 `/api/runtime/chat-session` 不可用
- `MASTRA_RUNTIME_TOKEN`: Mastra Runtime Bearer Token
- `AGENT_PLAZA_RUNTIME_USER_ID`: 广场同步时使用的受控用户标识，默认 `public-agent-plaza`

常用命令：

```sh
pnpm --filter @agents-use/api dev
pnpm --filter @agents-use/api typecheck
pnpm --filter @agents-use/api test
```

技术栈与全局架构保持一致：

- 后端框架：Fastify
- 数据契约：TypeScript + Zod 共享包
- 测试：Vitest
- API 文档：OpenAPI + Swagger UI
