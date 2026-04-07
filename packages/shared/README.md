# packages/shared

该目录用于集中维护前后端共享契约，包括：

- 领域类型与 DTO
- 运行时 schema
- 状态常量与公共枚举

当前已完成 `P0-03 共享契约包 packages/shared 初始化`，并补充了 `P0-07 Mastra 接入封装与连通性验证`、`P2-02 Artifact Action 交互通道` 契约。

## 当前提供的共享契约

- `AgentEntry`、`Run`、`Artifact`
- `ApiError`、`ApiResponse`
- `AgentEntryStatus`、`AgentTargetType`、`RunStatus`、`ArtifactKind`
- `MastraTarget`、`AiGatewayError`、`MastraConnectivityCheck`
- 对应的 Zod schema、状态常量和通用响应构造函数

## 导出入口

- 根入口：`@agents-use/shared`
- 分组导出：
  - `constants`
  - `schemas`

## Artifact Action 契约

- `ArtifactActionRequest` / `RunArtifactActionRequest`
- `ArtifactActionDefinition` 与 payload schema
- `ArtifactActionResult`、`ApiResponse` 与标准错误码
- 动作请求与 payload 的校验函数
