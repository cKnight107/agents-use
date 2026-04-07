# Mastra 集成知识

## 技术约定

### Workflow run detail 字段选择

- `GET /workflows/{workflowId}/runs/{runId}` 的 `fields` 参数不要请求 `status`
- 当前稳定字段集合应限制为：
  - `result`
  - `error`
  - `payload`
  - `steps`
  - `activeStepsPath`
  - `serializedStepGraph`
- 运行状态应从顶层 `status` / `state` 或 `payload.status` / `payload.state` 推导，而不是把 `status` 当作可选查询字段

### Product API 的 workflow 执行链

- 当 Product API 已经自行生成并持久化 `runId` 时，稳定调用链应为：
  - `create-run?runId=...`
  - `stream?runId=...`
  - `runs/{runId}`
- Mastra Studio 中额外一次不带 `runId` 的 `create-run` 更接近客户端初始化流程，不是产品侧执行 workflow 的必需步骤
- `start()` 是 fire-and-forget；若要在当前请求内拿到稳定状态，应使用 `stream()` 后再读取 run detail

## 踩坑记录

### `perStep: true` 会让多步 workflow 首步后误入 `paused`

- 在 2026-04-03 的本地 runtime 实测中，多步 workflow 的 `stream` 请求一旦携带 `perStep: true`，会在首个 step 结束后返回 `workflow-paused`
- 同一 workflow 在不传 `perStep` 时可继续执行到后续步骤并正常完成
- `closeOnSuspend: true` 本身不是问题根因；真正导致首步后停住的是 `perStep: true`
- 因此普通同步执行 workflow 时，不要默认开启 `perStep`
