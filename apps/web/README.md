# apps/web

该目录为主前端应用预留落位，职责如下：

- 承载用户侧广场、详情、运行工作台和历史页面
- 内嵌后台管理路由
- 消费 `packages/shared`、`packages/ui` 与 `packages/ai-sdk`

当前已完成 `P0-04 前端应用壳与路由骨架`，包含：

- 基于 `Next.js App Router + React + Tailwind CSS` 的前端应用壳
- 统一应用壳与导航
- 核心路由：`/`、`/agents`、`/agents/:id`、`/runs/:id`、`/history`、`/admin/agent-entries`
- 基于方案 C 的“展厅与工作台混合”视觉结构
- 运行页 `statusPanel + messagePanel + artifactWorkspace` 三段式布局
- 使用共享契约类型的静态假数据与未接入提示

当前已补充 `P1-01 Agent 广场列表页` 的最小实现，包含：

- `/agents` 与 `/` 页面通过 Product API 拉取 Agent 广场列表
- 广场页默认只展示 `active` Agent Entry
- 明确的加载态、空态、错误态与重试入口
- 列表卡片可跳转到 `/agents/:id` 详情页

本目录同时保留 `P2-02 Artifact Action 交互通道` 的前端提交通道封装，包含：

- `createArtifactActionClient`：构造动作请求并发起提交
- 同一动作的进行中去重，避免双击导致重复提交
- `createHttpArtifactActionTransport`：后续接真实 HTTP 层的适配点
- `buildRunArtifactActionEndpoint`：统一动作接口路径生成

常用命令：

```sh
pnpm --filter @agents-use/web dev
pnpm --filter @agents-use/web typecheck
pnpm --filter @agents-use/web test
pnpm --filter @agents-use/web build
pnpm --filter @agents-use/web start
```
