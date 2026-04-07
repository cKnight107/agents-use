---
title: 工程上下文规范
version: 1.0
date_created: 2026-04-03
last_updated: 2026-04-03
owner: chenkai
tags:
  - rules
  - project-context
  - architecture
---

# 工程上下文

本文件定义当前仓库的工程结构、分层职责和核心依赖，作为后续实现、重构和代码评审的默认上下文。

## 目标
- 让新增实现与现有 Monorepo 骨架保持一致
- 明确各工作区边界，避免跨层直接耦合
- 为后续拆分模块、补齐测试和接入 AI 能力提供稳定落点

## 当前工作区结构

```txt
apps/
  web/
  api/
packages/
  shared/
  ui/
  ai-sdk/
  database/
docs/
  rules/
```

## 工作区职责

### `apps/web`
- 承载用户可见的 Web 前端
- 负责页面路由、会话交互、状态呈现和错误反馈
- 可以依赖 `@agents-use/shared`、`@agents-use/ui`、`@agents-use/ai-sdk`
- 不得直接访问数据库或绕过产品后端写入产品域数据

### `apps/api`
- 承载产品后端和 BFF 能力
- 负责鉴权、目标校验、数据归一化、产品域接口和 OpenAPI 暴露
- 可以依赖 `@agents-use/shared`、`@agents-use/database`、`@agents-use/ai-sdk`
- 不得把路由层写成纯脚本堆积区，必须保留清晰服务边界

### `packages/shared`
- 放置共享类型、Zod Schema、DTO、常量和跨端契约
- 是前后端共享数据结构的唯一可信来源
- 不得依赖 `apps/*`

### `packages/ui`
- 放置跨页面复用的 UI 组件、样式令牌和渲染辅助能力
- 应尽量保持无业务状态或最小业务耦合
- 不得依赖 `apps/*` 或数据库实现

### `packages/ai-sdk`
- 放置 AI 交互相关的共享封装、协议适配和运行时桥接能力
- 用于隔离 `ai`、`@ai-sdk/react`、`@assistant-ui/*` 等外部依赖的使用细节
- 不应直接承载产品域业务规则

### `packages/database`
- 放置 Prisma 配置、数据库访问封装和持久化相关能力
- 负责数据访问边界，不负责页面和接口协议组装
- 不得被 `apps/web` 直接依赖

## 分层约束

### 前端分层
- 页面入口层：负责路由、页面级布局和数据装配
- Feature 层：负责单个业务流程的状态推进和交互编排
- 组件层：负责纯展示或轻交互单元
- 数据访问层：负责调用产品 API、AI Runtime 或做响应适配
- 共享契约层：负责从 `packages/shared` 消费统一类型和 Schema

### 后端分层
- Route 或 Controller 层：定义 HTTP 路由、参数读取和响应格式
- Schema 层：负责请求、响应和外部输入校验
- Service 层：负责业务流程、状态流转和错误归一化
- Repository 层：负责数据库访问和持久化读写
- Adapter 层：负责外部 AI Runtime、第三方服务和内部协议转换

## 依赖方向
- `apps/*` 可以依赖 `packages/*`
- `packages/*` 之间仅允许为明确能力复用建立单向依赖
- `packages/shared` 必须尽量位于依赖图底部，避免反向依赖高层实现
- `packages/database` 只能被服务端或服务端构建链路消费
- 任一模块都不得通过相对路径跨工作区引用源码，必须通过工作区包名引用

## 核心依赖现状

### 根级工具链
- 包管理器：`pnpm`
- 语言与构建基础：`typescript`、`tsx`
- 工作区脚本入口：根级 `dev`、`build`、`typecheck`、`lint`、`test`

### 前端核心依赖
- Web 框架：`next`
- UI 运行时：`react`、`react-dom`
- AI/UI 集成：`ai`、`@ai-sdk/react`、`@assistant-ui/react`、`@assistant-ui/react-ai-sdk`
- 内容渲染：`react-markdown`、`remark-gfm`
- 样式体系：`tailwindcss`、`postcss`

### 后端核心依赖
- HTTP 框架：`fastify`
- 接口文档：`@fastify/swagger`、`@fastify/swagger-ui`
- 测试：`vitest`

### 共享与数据层核心依赖
- 契约校验：`zod`
- 数据访问：`prisma`、`@prisma/client`

## 默认工程原则
- 功能优先按业务模块组织，再在模块内部做必要分层
- 所有跨端数据结构优先进入 `packages/shared`
- 所有数据库读写优先通过 `packages/database`
- 所有外部 AI 协议适配优先收口到 `packages/ai-sdk` 或 `apps/api` 的适配层
- 新增工作区前必须先证明现有目录无法合理承载该能力

## 变更要求
- 调整目录结构、依赖方向或职责归属前，必须先更新本文件和相关规则文档
- 若实际实现与本文冲突，以先修正文档为准，不允许实现长期偏离工程约束
