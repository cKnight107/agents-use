# 总览

本目录用于沉淀项目领域知识、背景上下文和术语说明，供实现时按需参考。

## 内容建议
- 业务概念
- 外部系统背景
- 数据模型背景
- 常见术语解释

# 知识索引
> 领域知识的轻量索引。每条用一句话说清核心逻辑。
> 格式：- **触发关键词**: 一句话核心逻辑 → `包名.类名.方法名`（可选）
## 业务知识
（随实践积累补充）
## 技术约定
- **Mastra workflow run detail fields**: `GET /workflows/{workflowId}/runs/{runId}` 不应请求 `status` 字段；状态应从顶层 `status/state` 或 `payload.status/state` 推导 → `packages/ai-sdk.src/mastra-gateway.getWorkflowRun`
- **Mastra workflow 执行链**: Product API 自管 `runId` 时，优先使用 `create-run?runId -> stream?runId -> runs/{runId}`，不依赖 Studio 的额外初始化请求 → `packages/ai-sdk.src/mastra-gateway.executeWorkflow`
## 踩坑记录
- **Mastra workflow stream perStep**: 当前本地 runtime 下，`stream` 请求携带 `perStep: true` 会让多步 workflow 在首个 step 后直接进入 `paused`，普通同步执行不要默认开启 → `packages/ai-sdk.src/mastra-gateway.executeWorkflow`
