# log

## 2026-04-03 Apply

### 实施
- 新增 `packages/shared/src/runtime-schema.ts`，统一承载 runtime schema 解析、递归规范化和 overlay merge 规则。
- `apps/api/src/modules/agent-entries/service.ts` 与 `apps/api/src/modules/runs/service.ts` 改为复用共享 schema 工具，后端在 catalog hydration 和 run 校验链路里都能识别 `{\"json\": {...}}` 包装层。
- `apps/web/src/entry-form-schema.ts` 改为递归 schema 建模：
  - 支持嵌套对象
  - 支持字符串、数字、整数、布尔、枚举、字符串数组
  - 支持 `required`、`description`、`format` 提示
  - 对 `oneOf/anyOf/allOf`、动态对象、无固定属性对象、非字符串数组节点启用局部 JSON 回退
- `apps/web/src/entry-execution-form.tsx` 改为递归渲染嵌套字段和局部 JSON 子编辑器，提交时按 schema 结构回组装 plain JSON object。
- `apps/web/src/artifact-renderers/registry.tsx` 增加通用结果摘要卡，统一展示运行状态、结果形态和步骤数量，不改变现有专属 renderer 的匹配顺序。

### 测试与验证证据
- `pnpm --filter @agents-use/shared test` 通过
- `pnpm --filter @agents-use/web test` 通过
- `pnpm --filter @agents-use/api test` 通过
- `pnpm --filter @agents-use/web typecheck` 通过
- `pnpm --filter @agents-use/api typecheck` 通过

### 新增测试覆盖
- `packages/shared/src/runtime-schema.test.ts`
  - 包装层解包
  - 嵌套 schema 递归规范化
  - overlay merge 保持 runtime 结构约束
- `apps/web/src/entry-form-schema.test.ts`
  - 数学 workflow 样例的嵌套字段建模
  - 复杂数组节点局部 JSON 回退
  - 提交时的默认值与嵌套对象组装
- `apps/api/src/modules/agent-entries/service.test.ts`
  - workflow hydration 时保留 overlay 元数据且不引入 runtime 未声明字段
- `apps/api/src/modules/runs/service.test.ts`
  - wrapped schema 输入校验
  - 嵌套必填字段缺失时返回 `INVALID_REQUEST`

### 阻塞与剩余风险
- 已尝试使用 `curl http://127.0.0.1:4111/api/workflows` 与 `curl http://localhost:4111/api/workflows` 获取真实 Mastra runtime 样本，均返回连接失败（exit code 7）。
- 因当前环境没有可访问的本地 runtime，`{\"json\": {...}}` 是否为真实 `/workflows/{id}` 响应包装层仍未取得在线样本证据；现阶段仅能基于仓库现有样例、OpenAPI 与适配代码完成兼容实现。
- 若后续真实 runtime 样本显示 `inputData` 或 schema 包装协议与当前推断不一致，需要回到 `spec.md` 更新输入契约和兼容规则。

## 2026-04-03 Fix

### 问题来源
- 用户反馈本地调用 API 已可成功获取 workflow 信息。
- 用户在页面执行 `lesson-prep-workflow` 时提供了真实 Mastra Runtime 报错：`GET /workflows/{workflowId}/runs/{runId}` 的 query 参数 `fields` 不接受 `status`，允许值为 `result`、`error`、`payload`、`steps`、`activeStepsPath`、`serializedStepGraph`。

### 修正动作
- 更新 `packages/ai-sdk/src/mastra-gateway.ts`，`executeWorkflow()` 在轮询 run detail 时不再请求 `fields=status`，只请求 `result`、`error`、`steps`、`payload`。
- 保留现有状态归一化逻辑，通过顶层 `status/state` 或 `payload.status/state` 推导产品域 `RunStatus`，避免把 Runtime 查询参数和产品侧状态模型绑定死。
- 更新 `packages/ai-sdk/src/mastra-gateway.test.ts`，将回归用例改为验证：
  - 请求 URL 不再包含 `status`
  - `waiting` 状态可从 `payload.status` 推导

### 验证证据
- `pnpm --filter @agents-use/ai-sdk test` 通过
- `pnpm --filter @agents-use/ai-sdk typecheck` 通过
- `pnpm --filter @agents-use/api test` 通过
- `pnpm --filter @agents-use/web test` 通过

### 额外发现
- 这次 fix 关闭的是 run detail 查询契约误判，不影响此前对 `inputData` 继续使用 plain JSON object 的决策。
- 用户侧 Runtime 已能返回 workflow 信息，说明此前“本地 runtime 不可达”的阻塞只适用于当时的执行环境，不应再被当作当前系统事实。

## 2026-04-03 Fix（二）

### 问题来源
- 用户反馈当前项目调用 workflow 时会停在“暂停/等待”状态，但在 Mastra Studio 中观察到的调用链是：
  - `POST /workflows/{workflowId}/create-run`
  - `POST /workflows/{workflowId}/create-run?runId=...`
  - `POST /workflows/{workflowId}/stream?runId=...`
- 结合 Mastra OpenAPI 与官方 `reference/client-js/workflows.md`，确认 `run.start()` 的语义是 fire-and-forget，只负责启动执行，不保证当前请求内拿到稳定结果。

### 修正动作
- 更新 `packages/ai-sdk/src/mastra-gateway.ts`，`executeWorkflow()` 由 `create-run -> start -> runs` 改为：
  - 保留受控 `runId` 调用 `create-run`
  - 使用 `POST /workflows/{workflowId}/stream?runId=...` 推进执行
  - stream 关闭后再调用 `GET /workflows/{workflowId}/runs/{runId}` 回填最终/等待态结果
- `stream` 请求体显式带上 `closeOnSuspend: true`，避免带 suspend 能力的 workflow 把当前 HTTP 请求无限挂住。
- 为 workflow stream 增加独立超时窗口，避免沿用普通探测请求的 5 秒超时导致正常 AI 执行被误判为超时。
- 更新 `packages/ai-sdk/src/mastra-gateway.test.ts`，覆盖：
  - `create-run -> stream -> runs` 请求顺序
  - `closeOnSuspend` 与 `Accept` 请求头
  - workflow stream 超时的标准化错误

### 验证证据
- `pnpm --filter @agents-use/ai-sdk test` 通过
- `pnpm --filter @agents-use/ai-sdk typecheck` 通过
- `pnpm --filter @agents-use/api test` 通过

### 额外发现
- 用户观察到的 Mastra Studio 首次不带 `runId` 的 `create-run` 更像 Studio 客户端自己的 run 实例初始化流程；对于 Product API 已经自行生成并持久化 `runId` 的场景，继续使用单次受控 `create-run?runId=...` 更稳妥，不会额外制造孤儿 run。

## 2026-04-03 Fix（三）

### 问题来源
- 用户继续反馈：即使改成 `create-run -> stream -> run detail`，当前项目触发的 workflow 仍只执行第一个节点。
- 通过直接读取本机 runtime 的 run detail，发现异常 run `3f7d1db6-2f97-4880-aa7a-843652e33670` 的真实状态是 `paused`，且 `stepExecutionPath` 只有 `prepare-grade-scope`。
- 使用本机无模型多步 workflow `branch-output-example` 做链路复现后确认：
  - `stream` 默认 body：执行成功
  - `stream + closeOnSuspend: true`：执行成功
  - `stream + perStep: true`：首个 step 结束后立即返回 `workflow-paused`
  - `stream + perStep: true + closeOnSuspend: true`：同样首步后立即 `paused`

### 修正动作
- 更新 `packages/ai-sdk/src/mastra-gateway.ts`，workflow `stream` 请求体中移除 `perStep: true`，仅保留 `closeOnSuspend: true`。
- 更新 `packages/ai-sdk/src/mastra-gateway.test.ts`，新增断言确保 workflow stream 请求不再发送 `perStep: true`。
- 将这次实测结论同步回 `spec.md`、`tasks.md`、`log.md`，把 `perStep` 明确标记为当前 Mastra runtime 下的风险参数。

### 验证证据
- 真实 runtime 对照实验：
  - `branch-output-example` 在不传 `perStep` 时，`status=success`，steps 正常推进到 `final-step`
  - `branch-output-example` 在传 `perStep: true` 时，`status=paused`，steps 仅有 `initial-step`
- `pnpm --filter @agents-use/ai-sdk test` 通过
- `pnpm --filter @agents-use/api test` 通过
- 直接使用当前仓库修正后的 `createMastraGateway()` 调用本机 `branch-output-example`，返回 `status=completed`，steps 包含 `initial-step`、`high-value-step`、`final-step`

### 额外发现
- 这说明当前问题的关键差异不在“双 create-run”，而在 `stream` body 参数；`perStep` 在当前本地 runtime（2026-04-03 实测）下更接近“逐步暂停执行”模式，而不是单纯多打一层 step 事件。

## 2026-04-03 Archive

### 知识沉淀
- 已确认将以下条目沉淀到 `docs/knowledge/mastra.md`：
  - workflow run detail 的字段选择约束
  - Product API 的稳定 workflow 执行链
  - `perStep: true` 会让多步 workflow 首步后误入 `paused` 的踩坑记录

### 收尾状态
- 已用真实 runtime workflow detail 样本关闭包装层待验证项
- 当前 change 可进入归档
