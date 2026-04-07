---
title: Workflow 详情页 Schema 表单化与通用结果工作区提案
version: 1.0
date_created: 2026-04-03
last_updated: 2026-04-03
owner: Codex
tags:
  - workflow
  - form
  - result
  - web
  - api
status: review
---

# Introduction

本提案用于解决 workflow 详情页仍依赖纯 JSON 输入的问题，并定义一期结果展示策略。目标是在不进入业务代码实现的前提下，先明确事实、边界、能力缺口、兼容策略与后续实施任务。

## 1. Purpose & Scope

本提案覆盖以下范围：

- 将 workflow 详情页输入能力从“纯 JSON 或简单顶层字段”提升为“基于 `agent_entries.input_schema` 自动建模的通用表单”
- 保留复杂节点的 JSON 回退能力，避免一期因 schema 异构导致不可用
- 将 workflow 运行结果的一期策略收敛为“通用结果工作区”，默认展示摘要、结构化结果、步骤轨迹与原始 JSON 折叠区
- 保留按 workflow 注册专属结果 renderer 的扩展点，但一期不新增具体专属视图

本提案不覆盖以下范围：

- 不新增具体 workflow 的专属结果卡片
- 不调整数据库表结构
- 不修改 Mastra Runtime 协议
- 不在 propose 阶段修改前后端业务代码

## 2. Definitions

- `Agent Entry`: 产品域中的目录项，承载展示信息、输入 schema、目标映射与详情配置
- `detailConfig.formSchema`: 覆盖或增强默认表单体验的前端配置 schema
- `input_schema`: `agent_entries` 表中的结构化输入 schema 字段，对应仓库里的 `inputSchema`
- `Runtime Workflow Detail`: Product API 通过 Mastra Runtime `GET /workflows/{workflowId}` 获取的 workflow 详情
- `通用结果工作区`: 运行页中对未知或未定制 workflow 统一启用的结果视图策略
- `局部 JSON 回退`: 遇到无法可靠建模的 schema 节点时，仅该节点改用 JSON 编辑，而不是整单退化为纯 JSON

## 3. 代码现状

### 3.1 当前输入建模能力

- `apps/web/src/entry-form-schema.ts:29-50` 只在 schema 根节点满足 `type === "object"` 且 `properties` 为普通对象时，才返回 `mode: "fields"`；否则统一退回 `mode: "json"`。
- `apps/web/src/entry-form-schema.ts:125-235` 当前字段映射只覆盖顶层 `boolean`、`number/integer`、`array`、`enum` 和默认文本输入，不支持嵌套对象、数组对象、`oneOf/anyOf`、格式化字段和局部递归建模。
- `apps/web/src/entry-form-schema.ts:114-123` 前端优先使用 `detailConfig.formSchema`，否则退回 `entry.inputSchema`。
- `apps/web/src/entry-form-schema.ts:59-111` 表单提交时，字段模式仅会拼出一层对象；JSON 模式则直接解析 `rootJson` 文本。
- `apps/web/src/entry-execution-form.tsx:18-27` 当表单模型是 `none` 时，详情页提示需要管理员补充 workflow schema 或 `detailConfig.formSchema`。
- `apps/web/src/entry-execution-form.tsx:61-91` 当前 UI 二选一：要么整个表单是一块 JSON textarea，要么整张表单是一组顶层字段，缺少混合模式。

### 3.2 当前 schema 来源与同步链路

- `apps/api/src/modules/agent-entries/service.ts:114-152` workflow 目录同步会把 Runtime 返回的 workflow 候选写回产品域 `agent_entries`。
- `apps/api/src/modules/agent-entries/service.ts:155-173` workflow 详情页加载前会再次用 Runtime `getWorkflowDetail()` 刷新 `inputSchema`。
- `apps/api/src/modules/agent-entries/service.ts:259-286` workflow 初次映射时直接把 Runtime 的 `inputSchema` 持久化到 `agent_entries.inputSchema`。
- `apps/api/src/modules/runs/service.ts:278-333` 运行页加载时同样会用 Runtime `inputSchema` 与 `detailConfig.formSchema` 做 merge，保证详情页和运行页看到的 schema 来源一致。
- `apps/api/src/modules/runs/service.ts:335-352` 当前 `toRuntimeSchemaRecord()` 只会把字符串解析成普通对象，不会进一步识别诸如 `{ "json": { ...draft-07 schema... } }` 的包装层。

### 3.3 当前运行校验与结果回填

- `apps/api/src/modules/runs/service.ts:76-94` 创建 Run 前会根据 Runtime 的 `workflowDetail.inputSchema` 校验用户提交的 `rawInput`。
- `apps/api/src/modules/runs/service.ts:108-134` 执行 workflow 后，Product API 直接使用用户提交对象作为 `inputData` 调用 Runtime。
- `apps/api/src/modules/runs/service.ts:187-253` 结果回填目前会生成两类 artifact：`task-result` 和 `steps`；若进入等待态，则再补一张“等待补充输入”结果卡。

### 3.4 当前结果展示能力

- `apps/web/src/artifact-renderers/registry.tsx:25-79` 结果渲染器已有注册表机制，支持 workflow 专属 renderer、通用 `task-result` renderer、`steps` renderer 和 JSON 兜底 renderer。
- `apps/web/src/artifact-renderers/registry.tsx:82-117` 运行页已经统一通过 `ArtifactWorkspace` 渲染 artifact 列表。
- `apps/web/src/artifact-renderers/registry.tsx:96-98` 代码已明确写明后续“标准 JSON、步骤轨迹还是 workflow 专属结果，都通过同一注册表挑选合适的展示器”。
- `apps/web/src/artifact-renderers/common.tsx:30-52` 每张 artifact 卡本身已经内置“查看原始 JSON”的折叠区。
- `apps/web/src/artifact-renderers/renderers/task-result.tsx:5-27` 通用结果卡已能将 `artifact.payload.result ?? artifact.payload` 做结构化展示。

### 3.5 Mastra API 与官方文档事实

- Mastra OpenAPI `GET /workflows/{workflowId}` 暴露 workflow 详情，返回 `inputSchema`、`outputSchema`、`steps`、`allSteps`、`stepGraph`。当前 OpenAPI 只把 `inputSchema`/`outputSchema` 描述为 `string`，没有对字符串内部 JSON 结构做更细约束。
- Mastra OpenAPI `POST /workflows/{workflowId}/start` 的请求体使用 `inputData` 承载真实业务输入，字段类型是开放的 JSON 值，没有要求包装成 `{ json: ... }`。
- Mastra OpenAPI `POST /workflows/{workflowId}/stream` 同样使用 `inputData` 承载真实业务输入，并要求显式 `runId`；请求体额外支持 `closeOnSuspend`，可在 workflow 进入 suspend/waiting 场景时主动结束当前流。
- 基于 2026-04-03 的本地 runtime 实测，`stream` 请求若携带 `perStep: true`，多步 workflow 会在首个 step 结束后直接返回 `workflow-paused`，即使该 workflow 本身不包含 suspend 节点；同一 workflow 在不传 `perStep` 时可继续执行到后续步骤。
- Mastra OpenAPI `GET /workflows/{workflowId}/runs/{runId}` 可以返回 `result`、`error`、`payload`、`steps`、`activeStepsPath`、`serializedStepGraph` 等字段，足以支撑通用结果工作区。
- 用户于 2026-04-03 提供的真实 Runtime 错误日志表明，`GET /workflows/{workflowId}/runs/{runId}` 的 `fields` 参数不接受 `status`，允许字段集合为 `result`、`error`、`payload`、`steps`、`activeStepsPath`、`serializedStepGraph`。
- 因此 Product API 适配层不能再请求 `fields=status`，运行状态需优先从顶层 `status/state` 或 `payload.status/state` 推导。
- Mastra 官方文档 `reference/workflows/workflow` 与 `docs/workflows/overview.md` 明确 workflow 的 `inputSchema`/`outputSchema` 来自 Zod schema；官方 Studio 也能根据 workflow 的 `inputSchema` 自动生成输入表单。
- Mastra 官方文档 `reference/client-js/workflows.md` 的示例始终以 `run.start({ inputData: {...} })` 的 plain object 形式提交输入，这说明用户输入协议本身是对象数据，而不是必须携带 schema 包装层。
- Mastra 官方文档 `reference/client-js/workflows.md` 同时明确 `run.start()` 是 fire-and-forget，只返回成功消息；若要等待执行推进并拿到实时状态，应使用 `run.stream()` 或后续 `runById()` 查询。

### 3.6 已知问题与推断

- 用户提供的当前 `agent_entries.input_schema` 样例为 `{\"json\": {\"type\": \"object\", ...}}`，这与现有前端要求的根节点直接为 `type: object` 不匹配，因此会退回纯 JSON。
- 基于 Mastra OpenAPI 与官方文档，本提案推断 `{\"json\": {...}}` 更像当前接入链路中的 schema 包装/存储形态，而不是 `inputData` 的提交协议本体。
- 上述推断已由官方文档和当前适配代码支撑，但 propose 阶段尚未拿到真实 Runtime `/workflows/{id}` 响应样本，因此一期实施前仍需用真实接口样本再核一次包装层形态。
- 用户于 2026-04-03 提供的真实运行日志已经额外确认：run detail 查询字段集合与此前适配假设不完全一致，`status` 不属于允许的 `fields` 值。
- 当前 Product API 仍按 `create-run -> start -> 立即读取 runs/{runId}` 执行 workflow；由于 `start()` 语义是异步启动而非等待完成，这会把尚未结束的 workflow 过早落库为 `pending/running/waiting_input`，表现为页面看起来“暂停”或停在中间态。

## 4. 功能点

### 4.1 一期输入体验

- 详情页应优先根据 `agent_entries.input_schema` 自动生成结构化表单
- 至少支持常见 JSON Schema 子集：
  - 根对象
  - 嵌套对象
  - 标量字段：`string`、`number`、`integer`、`boolean`
  - 枚举
  - 字符串数组
  - `required`
  - `description`
  - `format` 的基础 UI 提示能力
- 当 schema 存在无法可靠建模的节点时，应只对该节点启用 JSON 子编辑器，而不是整单回退成纯 JSON
- 若 `detailConfig.formSchema` 存在，应继续作为覆盖层参与建模，但不能破坏 Runtime schema 的必填和结构约束

### 4.2 一期结果体验

- 运行页继续沿用统一 `ArtifactWorkspace`
- 默认展示：
  - 结果摘要
  - 结构化结果卡片
  - steps 轨迹
  - 原始 JSON 折叠区
- 不在一期内新增当前数学备课 workflow 的专属结果 renderer
- 保留注册式扩展点，后续可按 workflow key/targetId 增加专属视图

## 5. 方案与技术决策

### 5.1 已确认决策

- 决策 D-001：输入侧采用用户确认的 A 档方案
  - 内容：基于 `agent_entries.input_schema` 自动生成“常见 JSON Schema 子集”的表单
  - 原因：现有顶层字段方案解决不彻底，纯配置表单又偏离“根据 schema 自动建模”的目标

- 决策 D-002：结果侧采用用户确认的 A 档方案
  - 内容：统一结果工作区，默认展示摘要、结构化结果、原始 JSON 折叠区和步骤轨迹
  - 原因：当前注册表已经具备通用渲染和后续扩展能力，一期无需同步引入单 workflow 定制

- 决策 D-003：输入提交协议继续以 plain JSON object 为主，不以 `{ json: ... }` 作为前端提交载荷
  - 依据：Mastra OpenAPI `POST /workflows/{workflowId}/start` 使用 `inputData` 接收任意 JSON；官方 workflow 文档示例也都是 `inputData: {...}`
  - 说明：这是基于现有 OpenAPI、官方文档和仓库适配代码的推断，实施前需用真实 runtime 样本再校验

- 决策 D-004：run detail 拉取时只请求 Runtime 明确接受的字段，不再请求 `status`
  - 内容：`GET /workflows/{workflowId}/runs/{runId}` 的 `fields` 参数仅请求 `result`、`error`、`steps`、`payload`
  - 原因：真实 Runtime 已返回字段校验错误，说明 `status` 不是合法查询字段；状态应通过顶层响应或 `payload.status/state` 反推

- 决策 D-005：Product API 同步创建 workflow run 时改为 `create-run -> stream -> run detail`，不再使用 `start -> immediate run detail`
  - 内容：保留受控 `runId`，先创建 run，再用 `POST /workflows/{workflowId}/stream?runId=...` 推进执行，流关闭后再读取 `GET /workflows/{workflowId}/runs/{runId}`
  - 原因：`start()` 是 fire-and-forget，无法保证当前 HTTP 请求内拿到稳定结果；`stream()` 才与 Mastra Studio 的执行方式和官方客户端语义一致

- 决策 D-006：Product API 调用 workflow `stream` 时不传 `perStep: true`
  - 内容：保留 `closeOnSuspend`，但移除 `perStep`
  - 原因：本地实测显示 `perStep` 会让多步 workflow 在第一步后直接进入 `paused`，与 Studio 默认执行行为不一致

### 5.2 放弃方案

- 放弃 F-001：继续只支持顶层简单字段
  - 原因：不能覆盖当前示例 schema 的包装层与未来更常见的嵌套结构

- 放弃 F-002：一期直接为数学备课 workflow 做专属结果视图
  - 原因：会把基础能力建设和业务定制耦合在一起，增加 propose 与 apply 阶段的不确定性

- 放弃 F-003：完全依赖 `detailConfig.formSchema` 手工配置表单
  - 原因：维护成本高，且不符合“根据 `input_schema` 自动建模”的目标

## 6. 变更范围

### 6.1 会修改的模块

- `apps/web`
  - `entry-form-schema.ts` 及其相关建模逻辑
  - `entry-execution-form.tsx` 的递归表单与局部 JSON 回退 UI
  - 结果渲染相关组件的通用布局增强
- `apps/api`
  - workflow schema 规范化与包装层解析逻辑
  - 运行输入校验逻辑与必要的 schema merge/normalize 逻辑
- `packages/ai-sdk`
  - workflow 执行链路、stream 调用封装与 run detail 回填逻辑
- `packages/shared`
  - 若当前共享契约无法表达“规范化后的 schema 节点模型”，需要补充共享类型

### 6.2 不会修改的模块

- `packages/database/prisma/*`
- `packages/database/src/generated/*`
- Mastra Runtime 服务端实现
- 当前已存在的 workflow 专属 renderer 行为

### 6.3 外部影响面

- workflow 详情页表单布局与交互会发生变化
- `POST /api/runs` 的请求载荷格式对外不变，仍然是 JSON
- 后端对 Runtime schema 的兼容与规范化逻辑会增强，但不应改变现有成功执行的 plain object 输入协议

## 7. Interfaces & Data Contracts

### 7.1 输入 schema 规范化提案

一期建议在服务端或共享层引入“schema 规范化”步骤，把 Runtime 返回值和产品域持久化值统一整理为前端可消费格式。

建议优先处理以下输入：

```json
{
  "json": {
    "type": "object",
    "$schema": "http://json-schema.org/draft-07/schema#",
    "required": ["grade", "problemType"],
    "properties": {
      "grade": {
        "enum": ["初一", "初二", "初三"],
        "type": "string",
        "description": "当前授课年级"
      },
      "imageUrl": {
        "type": "string",
        "format": "uri",
        "description": "公网可访问的题目图片 URL"
      },
      "imageData": {
        "type": "string",
        "minLength": 1,
        "description": "题目图片内容，支持 Base64 或 data URL"
      },
      "problemType": {
        "type": "string",
        "minLength": 1,
        "description": "题型，如压轴题、函数综合题、几何综合题"
      }
    },
    "additionalProperties": false
  }
}
```

建议规范化后输出为：

```json
{
  "type": "object",
  "$schema": "http://json-schema.org/draft-07/schema#",
  "required": ["grade", "problemType"],
  "properties": {
    "grade": {
      "enum": ["初一", "初二", "初三"],
      "type": "string",
      "description": "当前授课年级"
    },
    "imageUrl": {
      "type": "string",
      "format": "uri",
      "description": "公网可访问的题目图片 URL"
    },
    "imageData": {
      "type": "string",
      "minLength": 1,
      "description": "题目图片内容，支持 Base64 或 data URL"
    },
    "problemType": {
      "type": "string",
      "minLength": 1,
      "description": "题型，如压轴题、函数综合题、几何综合题"
    }
  },
  "additionalProperties": false
}
```

### 7.2 运行输入契约

- 前端提交给 `POST /api/runs` 的 `input` 继续保持 plain JSON 值
- Product API 调用 Mastra workflow 时，应使用受控 `runId` 执行 `create-run -> stream -> runs/{runId}` 链路；`stream` 请求体中的 `inputData` 继续直接承载该 plain JSON 值
- 若 workflow 进入 suspend/waiting 场景，`stream` 应显式使用 `closeOnSuspend` 结束当前流，再由后续 run detail 读取顶层状态与 payload
- 针对当前样例，期望提交的数据形态为：

```json
{
  "grade": "初三",
  "problemType": "函数综合题",
  "imageUrl": "https://example.com/problem.png"
}
```

- 不建议把用户输入包装为：

```json
{
  "json": {
    "grade": "初三",
    "problemType": "函数综合题"
  }
}
```

除非真实 runtime 样本证明当前 workflow 的 `inputData` 确实要求该包装。

### 7.3 结果展示契约

- 通用结果工作区继续以 artifact 为渲染单位
- `task-result` 继续视为结果主卡
- `steps` 继续视为轨迹卡
- 原始 JSON 继续通过 `ArtifactFrame` 的折叠区暴露
- 未来专属 renderer 仍通过注册表匹配 `agentEntry` 与 `artifact` 上下文实现

## 8. Requirements, Constraints & Guidelines

- **REQ-001**：系统必须能识别并规范化 `agent_entries.input_schema` 中的常见包装层，使可表单化 schema 不再整体退回 JSON。
- **REQ-002**：系统必须支持对象递归建模，至少覆盖嵌套对象、基础类型、枚举、字符串数组和必填字段。
- **REQ-003**：系统必须支持局部 JSON 回退；复杂节点不能拖累整张表单退回纯 JSON。
- **REQ-004**：系统必须保留 `detailConfig.formSchema` 作为覆盖层，但不得放松 Runtime schema 的必填与结构约束。
- **REQ-005**：`POST /api/runs` 的对外输入协议必须保持为 JSON 值，不引入新的前端调用协议。
- **REQ-006**：运行页必须维持统一 `ArtifactWorkspace`，默认展示通用结果卡、steps 轨迹和原始 JSON 折叠区。
- **REQ-007**：一期不得引入新的 workflow 专属结果 renderer 作为交付前置条件。
- **REQ-008**：Product API 在当前请求内同步创建 workflow run 时，必须等待 Mastra stream 结束或关闭后再回填 run detail，不能把 `start()` 的中间态直接当最终结果落库。
- **REQ-009**：Product API 调用 workflow `stream` 时不得默认开启 `perStep`，除非后续需求明确需要按 step 切分一次次恢复执行。
- **CON-001**：所有 schema 解析与结果渲染必须兼容现有 `apps/web`、`apps/api`、`packages/shared` 分层边界。
- **CON-002**：不得手改数据库生成目录与 Prisma 生成产物。
- **GUD-001**：优先在服务端统一做 schema 规范化，减少前端直接兼容多种 runtime schema 形态的负担。
- **GUD-002**：前端递归表单组件应优先走共享类型或稳定的内部 schema 节点模型，避免大量 `any` 或双重断言。

## 9. 风险

- **兼容风险**：若真实 runtime 对 `inputData` 的形态与当前文档推断不一致，前端构造的 payload 可能仍被后端校验或 runtime 执行拒绝。
- **复杂 schema 风险**：`oneOf/anyOf`、数组对象、联合类型和深层格式化字段可能超出一期可稳定覆盖范围，需要局部 JSON 回退策略兜底。
- **一致性风险**：若前端建模逻辑与后端校验逻辑分别演进，可能出现“前端能填、后端不过”或“前端填不出、后端其实支持”的漂移。
- **等待态风险**：当前系统已经把 `waiting/suspended/paused` 统一归一化为 `waiting_input`；若后续 resume 流程一并进入需求范围，会扩大本次实施面。
- **回滚风险**：若递归表单一次性替换现有简单字段模式，没有特性开关或清晰回退路径，可能影响所有 workflow 详情页。

## 10. Acceptance Criteria

- **AC-001**：Given `agent_entries.input_schema` 为 `{\"json\": {...object schema...}}`，When 进入 workflow 详情页，Then 页面展示结构化表单而不是整块 JSON 文本框。
- **AC-002**：Given 样例 schema 中 `grade` 为枚举、`problemType` 为必填字符串、`imageUrl` 为 URI 字符串，When 表单渲染，Then UI 至少能展示选择项、必填提示和合理的字段描述。
- **AC-003**：Given schema 中存在当前一期无法建模的复杂节点，When 表单渲染，Then 仅该节点回退为 JSON 子编辑器，其他字段保持结构化表单。
- **AC-004**：Given 用户通过表单提交数据，When 调用 `POST /api/runs`，Then 发送的 `input` 仍为 plain JSON 值，且能通过后端 runtime schema 校验。
- **AC-005**：Given workflow 执行成功且返回 `result` 与 `steps`，When 打开运行页，Then 页面展示通用结果卡、步骤轨迹卡和原始 JSON 折叠区。
- **AC-006**：Given workflow 未注册专属 renderer，When 展示结果，Then 仍能通过通用 renderer 正常展示，不因缺少业务定制而失败。
- **AC-007**：Given workflow 执行耗时超过即时轮询窗口但未真正 suspend，When 调用 `POST /api/runs`，Then Product API 不会因为 `start()` 的立即返回把 run 永久停在中间态，而会在 stream 关闭后再写入最终或等待态结果。
- **AC-008**：Given workflow 是普通多步流程且不包含 suspend 节点，When Product API 调用 `stream` 执行，Then run 不会在首个 step 后被误标记为 `paused`。

## 11. Test Automation Strategy

- **Test Levels**：Unit、Integration
- **前端单测**：
  - `entry-form-schema` 的 schema 规范化与递归建模
  - `collectFormInput` 对嵌套对象、数组和局部 JSON 节点的组装
  - 通用结果 renderer 的回退行为
- **后端单测**：
  - Runtime schema 规范化
  - `validateInputAgainstRuntimeSchema()` 与规范化后 schema 的一致性
- **集成测试**：
  - `GET /api/agent-entries/:key` 返回的 `inputSchema` 是否已规范化到前端可消费格式
  - `POST /api/runs` 对样例数学 workflow 输入的端到端成功路径
- **Coverage Requirements**：至少覆盖当前已知包装层 schema 和一类复杂节点局部回退样例

## 12. Rationale & Context

- 当前仓库已经有“模式驱动详情页”和“注册式结果工作区”的基础设施，问题不在于完全没有设计，而在于 workflow schema 建模能力只停留在顶层字段。
- 现有结果渲染已经具备专属 renderer + 通用 renderer + JSON 折叠的组合，一期继续沿用该结构最稳，不需要同步推进业务定制。
- 把 schema 规范化前置到服务端或共享层，可以让前端聚焦 UI 建模，而不是在页面里直接兼容 Runtime 的多种原始返回形态。

## 13. Dependencies & External Integrations

### External Systems

- **EXT-001**：Mastra Runtime Workflow API
  - 用途：提供 workflow 详情、执行入口和 run 详情结果

### Data Dependencies

- **DAT-001**：`agent_entries.input_schema`
  - 用途：作为 workflow 详情页输入建模的持久化来源

### Technology Platform Dependencies

- **PLT-001**：Next.js + React 前端壳
- **PLT-002**：Fastify Product API
- **PLT-003**：共享 Zod / TypeScript 契约层

## 14. Examples & Edge Cases

### 14.1 当前样例 schema

```json
{
  "json": {
    "type": "object",
    "$schema": "http://json-schema.org/draft-07/schema#",
    "required": ["grade", "problemType"],
    "properties": {
      "grade": {
        "enum": ["初一", "初二", "初三"],
        "type": "string",
        "description": "当前授课年级"
      },
      "imageUrl": {
        "type": "string",
        "format": "uri",
        "description": "公网可访问的题目图片 URL"
      },
      "imageData": {
        "type": "string",
        "minLength": 1,
        "description": "题目图片内容，支持 Base64 或 data URL"
      },
      "problemType": {
        "type": "string",
        "minLength": 1,
        "description": "题型，如压轴题、函数综合题、几何综合题"
      }
    },
    "additionalProperties": false
  }
}
```

### 14.2 一期 UI 映射建议

- `grade`: `select`
- `problemType`: `text`
- `imageUrl`: `url` 或带 URI 提示的 `text`
- `imageData`: `textarea`

### 14.3 边界样例

- 根节点不是对象：整单回退 JSON
- 对象中出现 `oneOf/anyOf`：该字段局部回退 JSON
- 数组元素不是纯字符串：该字段局部回退 JSON
- `additionalProperties: true` 的开放对象：建议局部回退 JSON，避免误建模

## 15. Validation Criteria

- 能证明 schema 包装层规范化后，当前样例不再整单退回 JSON
- 能证明前端生成的 payload 仍能通过后端 runtime schema 校验
- 能证明运行页在无专属 renderer 的 workflow 上仍有稳定结果展示
- 能证明现有天气、教学等已注册 renderer 的匹配逻辑不被破坏

## 16. 待澄清 / 待验证

- **OPEN-001**：需要在 apply 阶段用真实 Mastra `/workflows/{workflowId}` 响应样本复核 `{\"json\": {...}}` 是否是稳定包装层，而不是某个特定 workflow 的偶发形态。
- **OPEN-002**：需要在 apply 阶段确定 schema 规范化放在 `apps/api` 还是抽到 `packages/shared` 更合适；当前提案倾向于优先放在服务端并暴露稳定结果给前端。

## 17. Related Specifications / Further Reading

- 仓库规则：`docs/rules/project-context.md`
- 仓库规则：`docs/rules/code-style.md`
- 仓库规则：`docs/rules/ts.md`
- Mastra OpenAPI：
  - `GET /workflows/{workflowId}`
  - `POST /workflows/{workflowId}/start`
  - `POST /workflows/{workflowId}/stream`
  - `GET /workflows/{workflowId}/runs/{runId}`
- Mastra 文档：
  - `reference/workflows/workflow`
  - `reference/client-js/workflows.md`
  - `docs/workflows/overview.md`
  - `docs/workflows/suspend-and-resume`
