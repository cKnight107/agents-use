---
title: Mastra 集成开发规范
version: 1.0
date_created: 2026-04-01
last_updated: 2026-04-01
owner: chenkai
tags:
  - rules
  - mastra
  - integration
  - ai
---

# Introduction

本文档定义当前产品项目与外部 Mastra Runtime 协作时的开发规范。目标是明确系统边界、协议约束、运行时身份传递、流式处理、存储职责与后续扩展原则，避免产品层与 AI Runtime 紧耦合。

## 1. Purpose & Scope

本规范适用于：

- 当前产品项目调用 Mastra Runtime 的所有代码
- 产品后端中的 AI Gateway、Run 管理与 Artifact 归一化逻辑
- 前端消费 AI 输出时对数据与状态的处理方式

本规范不适用于：

- `mastra-demo` 仓库内部 agent、tool、workflow 的具体实现
- 大模型 Prompt 设计与评估策略细节

## 2. Definitions

- **Mastra Runtime**: 基于 `@mastra/core` 和 `@mastra/server` 暴露 HTTP 与流式接口的独立 AI 服务。
- **Mastra Handler**: `@mastra/server` 提供的 typed HTTP handlers，可暴露 agents、workflows、memory 等能力。
- **Mastra Resource ID**: 运行时用户隔离标识。在 `mastra-demo` 中通过 JWT `sub` 映射到 `MASTRA_RESOURCE_ID_KEY`。
- **AI Gateway**: 产品后端中专门负责调用 Mastra Runtime、转译事件与归一化错误的模块。
- **Normalized Run Event**: 产品层统一后的流式事件，不等于底层 Mastra 原始事件。
- **Target**: Agent Entry 映射到的底层执行目标，可为 `agent` 或 `workflow`。

## 3. Requirements, Constraints & Guidelines

- **REQ-001**: 当前产品允许前端与产品后端直接访问 Mastra Runtime 的公开接口，具体路径按场景选择。
- **REQ-002**: 无论由前端还是产品后端访问 Mastra Runtime，都必须使用受控身份信息或受控访问凭证。
- **REQ-003**: 产品后端必须将底层 agent 与 workflow 统一抽象为 `Run`，用于产品域管理。
- **REQ-004**: 当结果需要进入产品域存储、后台或历史系统时，产品后端必须对 Mastra 返回的数据进行归一化处理。
- **REQ-005**: 流式执行必须支持状态事件、文本事件、Artifact 事件、错误事件和完成事件。
- **REQ-006**: 产品侧必须只存运行摘要、最终结果、产物元数据和 Mastra 关联 ID。
- **REQ-007**: 产品侧必须支持未知事件或未知 Artifact 的兜底处理。
- **REQ-008**: 所有与 Mastra 相关的调用必须经过可观测封装，至少记录目标、状态、耗时和错误摘要。
- **REQ-009**: 若需要查询 Mastra Runtime 当前可用 API，必须优先通过已配置的 MCP 读取或刷新 OpenAPI Spec，不得仅依赖记忆、截图或口头描述，MCP名称为mastraAPI。

- **CON-001**: 不在产品后端重复实现 agent、workflow、memory 逻辑。
- **CON-002**: 不在产品数据库中复制完整聊天消息历史。
- **CON-003**: 前端可以访问 Mastra 公开 chat/workflow/network 路由，但不应依赖 Mastra 私有内部实现细节。
- **CON-004**: 不直接依赖 Mastra 内部未稳定的私有实现细节。

- **SEC-001**: 调用 Mastra Runtime 时必须带有鉴权信息，且不得将高权限服务端密钥泄露到浏览器。
- **SEC-002**: 若 Mastra Runtime 使用 JWT 鉴权，则前端仅可使用受控、短生命周期或低权限访问凭证；产品后端可负责签发、转发或安全映射。
- **SEC-003**: 所有从 Mastra 返回的结构化数据在进入前端或产品域存储前必须经过 schema 校验和过滤。
- **SEC-004**: 通过 MCP 或其他调试方式调用 Mastra API 时，必须按接口配置补齐鉴权头，例如 `Authorization` 或 Runtime 要求的其他身份头，不得省略鉴权前提直接验证接口可用性。

- **GUD-001**: 优先依赖 Mastra 官方 `@mastra/server` 暴露的稳定 HTTP/stream 能力。
- **GUD-002**: 对需要持久化或跨页面复用的结果，优先通过产品层定义“归一化事件协议”，降低 Mastra 升级对前端的影响。
- **GUD-003**: 任何新接入的 Mastra 能力都必须先明确其归属是产品可见能力还是 runtime 内部能力。
- **GUD-004**: 排查 Mastra API 细节时，应先查看 MCP 中暴露的 OpenAPI 路径、请求头和请求体，再决定是否进入运行时源码确认实现。
- **GUD-005**: 若需查看 Mastra 项目实现，允许跨项目读取 `/Users/chenkai/Dev/code/mastra-demo`；若需查看包级文档，优先查阅 `/Users/chenkai/Dev/code/mastra-demo/node_modules/@mastra` 下各包的 `dist/docs` 文档。

- **PAT-001**: 采用双路径模式：`Frontend -> Mastra` 负责实时交互，`Product API -> Mastra -> Normalizer -> Run Store` 负责产品域同步与后台能力。
- **PAT-002**: 使用 `AgentEntry.targetType + AgentEntry.targetId` 映射到底层 Mastra 目标。
- **PAT-003**: 使用 `assistant-ui` 承载主会话 UI，使用 `@mastra/ai-sdk` 作为协议桥接层。
- **PAT-004**: `@copilotkit/runtime` 只作为后续页面内智能协作增强层，不作为当前主链路唯一入口。

## 4. Interfaces & Data Contracts

### 4.1 Source Constraints from Local Mastra Runtime

根据本地 [README.md](../../mastra-demo/README.md) 与 `@mastra/server`、`@mastra/core` 包文档，当前 `mastra-demo` 已具备以下已知事实：

| Fact | Impact on Product |
| --- | --- |
| Mastra Runtime 已启用 JWT 鉴权 | 前端直连和后端直连都需要处理受控鉴权 |
| JWT `sub` 被映射为 `MASTRA_RESOURCE_ID_KEY` | 任何访问路径都必须保证单用户身份的 `sub` 稳定 |
| Runtime 暴露 agents、workflows、memory 等 HTTP handler 能力 | 前后端都可以消费公开能力，但应限制在公开路由与允许的目标范围内 |
| Runtime 负责 memory 和完整会话存储 | 产品后端不重复存储完整聊天历史 |
| Runtime API 可通过 MCP 刷新并读取 OpenAPI Spec | 查询接口时应以 MCP 返回的最新 Spec 为准，并结合鉴权配置调用 |
| `mastra-demo` 与 `@mastra/*/dist/docs` 可作为跨项目参考源 | 排查实现和文档时可跨仓库查看，但产品规则仍以当前仓库规范为准 |

### 4.2 Product-to-Mastra Contract

```ts
type MastraTarget = {
  targetType: "agent" | "workflow";
  targetId: string;
};

type ProductRunCreateInput = {
  runId: string;
  userId: string;
  target: MastraTarget;
  input: Record<string, unknown>;
};

type NormalizedRunEvent =
  | { type: "status"; status: "pending" | "running" | "waiting_input" | "completed" | "failed" | "cancelled" }
  | { type: "message"; role: "assistant" | "system"; text: string }
  | { type: "artifact"; kind: string; title: string; payload: Record<string, unknown> }
  | { type: "error"; code: string; message: string }
  | { type: "done" };
```

### 4.3 Frontend-to-Mastra Contract

```ts
type FrontendMastraAccess = {
  endpoint: string;
  authMode: "jwt" | "session-bridged";
  targetPath: string;
};
```

### 4.4 Responsibility Split

| Concern | Product Project | Mastra Runtime |
| --- | --- | --- |
| 用户身份入口 | Yes | No |
| Agent 广场展示配置 | Yes | No |
| Agent/workflow 实际执行 | No | Yes |
| 完整会话历史 | No | Yes |
| 运行摘要和最终结果 | Yes | Partial |
| 前端实时流式交互 | Partial | Yes |
| 结构化结果归一化 | Yes | Partial |
| Tool 实现 | No | Yes |
| Workflow 图和编排 | No | Yes |

### 4.5 Error Contract

产品层对 Mastra 错误应至少归一化为以下结构：

```ts
type AiGatewayError = {
  code:
    | "RUNTIME_UNAUTHORIZED"
    | "RUNTIME_TARGET_NOT_FOUND"
    | "RUNTIME_BAD_RESPONSE"
    | "RUNTIME_TIMEOUT"
    | "RUNTIME_STREAM_ABORTED"
    | "RUNTIME_UNKNOWN_ERROR";
  message: string;
  retryable: boolean;
};
```

## 5. Acceptance Criteria

- **AC-001**: Given 前端直连 Mastra Runtime, When 发起聊天或工作流请求, Then 必须仅访问被允许的公开路由并携带受控凭证。
- **AC-002**: Given 前端或产品后端将用户身份映射到 Runtime, When 同一用户多次发起 Run, Then Runtime 中的隔离标识必须稳定一致。
- **AC-003**: Given 某个 Agent Entry 指向 workflow, When 前端执行, Then 前端可以直接消费 Runtime 流，但产品域仍可统一记录为 `Run`。
- **AC-004**: Given Mastra Runtime 返回未知结构化数据, When 前端直连或产品后端归一化处理, Then 系统必须提供可识别兜底而不是直接导致页面崩溃。
- **AC-005**: Given Runtime 鉴权失败或目标不存在, When 前端或产品后端处理异常, Then 必须返回标准化错误码或错误提示；若存在产品侧 Run，则需同步失败状态。
- **AC-006**: Given 产品侧不存完整对话历史, When 查询历史记录, Then 仍必须能查看摘要、结果、状态与关联 Runtime ID。

## 6. Test Automation Strategy

- **Test Levels**: Unit、Integration、Contract
- **Frameworks**: `Vitest`
- **Test Data Management**: 使用测试目标和模拟 JWT；对 Runtime 交互采用 stub 或本地测试实例
- **CI/CD Integration**: 每次涉及 AI Gateway 变更时，至少执行归一化逻辑测试与错误映射测试
- **Coverage Requirements**: 重点覆盖身份映射、目标路由选择、错误归一化、流事件归一化
- **Performance Testing**: 验证单次 Run 的首包时间、流式过程稳定性与超时回收

## 7. Rationale & Context

根据本地 Mastra 文档与 `mastra-demo` 已有实现，Mastra 官方定位清晰：

- `@mastra/core` 提供 agents、workflows、tools、memory、storage 等核心能力
- `@mastra/server` 提供 typed HTTP handlers，可暴露 agents、workflows、memory、telemetry 等接口

同时，Mastra AI SDK 文档直接展示了前端把 `useChat()` 的 `api` 指向 `http://localhost:4111/chat` 的方式；assistant-ui 也提供了独立 Mastra 服务的 Separate Server Integration。这说明前端直连公开 Mastra 接口是官方支持的模式之一。

因此，当前产品层最合理的角色不是再次实现 AI 运行时，而是：

- 做产品域管理
- 对需要进入产品域的数据做协议收口
- 做前端可消费的数据归一化
- 做后续商业化和后台能力的承接层

这能让 Mastra 升级、agent 变更、workflow 扩展都留在 runtime 侧，而不污染产品前端；同时保留前端直连的开发效率优势。

## 8. Dependencies & External Integrations

### External Systems
- **EXT-001**: `mastra-demo` 独立 Runtime 服务

### Third-Party Services
- **SVC-001**: `@mastra/core` 能力集合，对应 agent、workflow、memory、storage
- **SVC-002**: `@mastra/server` HTTP handler 能力
- **SVC-003**: `@mastra/auth` 或等效鉴权能力

### Infrastructure Dependencies
- **INF-001**: 可用的 HTTP 与流式传输通道
- **INF-002**: Runtime 持久化所需数据库

### Data Dependencies
- **DAT-001**: Runtime 返回的消息、状态、Artifact、错误事件
- **DAT-002**: 产品侧维护的 Agent Entry 到 Runtime target 映射

### Technology Platform Dependencies
- **PLT-001**: Node.js 运行环境
- **PLT-002**: TypeScript

### Compliance Dependencies
- **COM-001**: 基础运行日志与错误可追踪性

## 9. Examples & Edge Cases

```ts
// Edge Case A: Agent Entry 指向的 targetId 已被 Runtime 删除
// 处理方式：产品后端返回 RUNTIME_TARGET_NOT_FOUND，并将 Run 标记为 failed

// Edge Case B: Runtime 在流式过程中断开连接
// 处理方式：产品后端写入 RUNTIME_STREAM_ABORTED，并结束 SSE

// Edge Case C: Runtime 返回新的 artifact kind
// 处理方式：产品后端允许透传到通用 artifact 通道，但前端必须有兜底渲染

// Edge Case D: 单用户身份固定，但后续出现多环境调试
// 处理方式：sub 的稳定性以“用户 + 环境”维度定义，不混用生产和开发身份
```

## 10. Validation Criteria

- 前端和产品后端都只允许访问 Mastra 的公开接口
- 进入产品域的数据必须经过 Product API 或等效产品层封装
- 所有 Runtime 错误必须能在前端或产品层被稳定处理
- 所有 Runtime 返回的结构化结果必须经过校验或兜底处理
- 产品数据库中不得把完整消息历史作为主存储来源

## 11. Related Specifications / Further Reading

- [Mastra Runtime README](../../mastra-demo/README.md)
- [mastra-demo 项目根目录](/Users/chenkai/Dev/code/mastra-demo)
- [@mastra 包文档目录](/Users/chenkai/Dev/code/mastra-demo/node_modules/@mastra)
- [@mastra/server README](../../mastra-demo/node_modules/.pnpm/@mastra+server@1.18.0_@mastra+core@1.18.0_@standard-community+standard-json@0.3.5_@stan_ad4ee34facb07197b52309d2d441af4f/node_modules/@mastra/server/README.md)
- [@mastra/core README](../../mastra-demo/node_modules/.pnpm/@mastra+core@1.18.0_@standard-community+standard-json@0.3.5_@standard-schema+spec@1.1.0_902097b46e0720db4a09f0c5c90ed562/node_modules/@mastra/core/README.md)
