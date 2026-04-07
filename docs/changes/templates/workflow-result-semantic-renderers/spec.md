---
title: Workflow 结果页语义化展示提案
version: 1.0
date_created: 2026-04-04
last_updated: 2026-04-04
owner: Codex
tags:
  - workflow
  - result
  - ui
  - web
status: proposed
---

# Introduction

本提案用于解决 `/runs/{runId}` 工作台中 workflow 结果“结构化但不够聚焦”的问题。当前系统已经支持通用结果卡和个别 workflow 专属 renderer，但 lesson-prep 一类结果仍主要按 JSON 形状展开，没有把“易错点、知识点、解题思路”这类业务重点提升为首屏信息层级。

本提案仅覆盖结果展示策略，不进入业务代码实现。

## 1. Purpose & Scope

本提案覆盖以下范围：

- 优化 `/runs/{runId}` 工作台中 `task-result` 的结果展示层级
- 明确“统一工作台骨架 + workflow 语义化结果视图”的设计边界
- 为 `lesson-prep-workflow` 这类教学型输出定义更可读的展示结构
- 保留原始 JSON 和通用 renderer 兜底能力

本提案不覆盖以下范围：

- 不调整 workflow 执行链路、run 状态机或 artifact 落库结构
- 不修改 Mastra Runtime 返回协议
- 不在 propose 阶段修改前端、后端、测试或配置代码

## 2. Definitions

- `ArtifactWorkspace`：运行页中的 Artifact 展示区域，负责统一承载结果卡、步骤卡和原始 JSON 折叠区
- `task-result`：当前 workflow 结果主卡，artifact payload 中的 `result` 承载主结果
- `通用 renderer`：按 JSON 的标量、数组、对象结构通用展示的 renderer
- `专属 renderer`：按特定 workflow 的业务语义做字段优先级和版式编排的 renderer
- `语义化分区`：不是按 JSON 类型拆块，而是按用户任务目标拆成“结论、风险、知识点、行动建议”等阅读单元

## 3. 代码现状

### 3.1 运行页容器和工作台骨架已存在

- `apps/web/app/runs/[id]/page.tsx:1-29` 运行页通过 `loadRunWorkspaceForPage()` 加载工作台数据，并交给 `RunWorkspaceScreen` 渲染。
- `apps/web/src/site-shell.tsx:296-414` 运行页已经固定为三栏工作台布局：状态区、会话区、Artifact 工作区，结果页不是空白页，而是有明确容器。
- `apps/web/src/artifact-renderers/registry.tsx:85-102` `ArtifactWorkspace` 会先渲染摘要卡，再逐个渲染 artifact 卡片。

### 3.2 当前结果渲染是“注册表 + 专属 renderer + 通用兜底”

- `apps/web/src/artifact-renderers/registry.tsx:21-81` 已有注册表机制，可根据 `agentEntry` 和 `artifact` 选择专属 renderer、步骤 renderer、通用 `task-result` renderer 和 JSON 兜底 renderer。
- `apps/web/src/workflow-artifact-renderers.test.ts:40-55` 当前代码已明确让 `lesson-prep` 的 `task-result` 命中 `lesson-prep-result` 专属 renderer。
- `docs/archives/workflow-schema-form-result-fallback/spec.md:136-143` 已归档提案曾把“一期不新增具体 workflow 专属结果视图”列为方案边界；而当前前端代码已存在 `lesson-prep` 专属 renderer，说明系统实际状态已进入“允许局部专属结果视图”的阶段。

### 3.3 lesson-prep 当前专属 renderer 仍偏“结构展开”，还不算“语义展示”

- `apps/web/src/artifact-renderers/renderers/lesson-prep.tsx:13-51` 当前 `LessonPrepArtifactView` 只做了两件事：
  - 把标量字段放到顶部 metric card
  - 把非标量字段按 `SectionCard + SmartJsonValue` 展开
- `apps/web/src/artifact-renderers/common.tsx:92-183` `SmartJsonValue` 的核心逻辑仍是按 JSON 类型递归渲染，不理解 `commonMistakes`、`knowledgePoints`、`solutionApproach` 的业务语义。
- 因此像 `commonMistakes` 这样的高价值字段，目前只会被渲染成普通数组条目；像 `knowledgePoints` 这样的对象数组，也只是“条目 1 / 条目 2”式展开，没有形成教学阅读顺序。

### 3.4 当前主结果来自 artifact payload.result，数据层不缺字段，缺的是展示编排

- `apps/api/src/modules/runs/service.ts:172-214` workflow 成功执行后会把 runtime 返回的 `result` 落入 `task-result` artifact 的 `payload.result`。
- `apps/web/src/artifact-renderers/common.tsx:259-261` 前端当前直接读取 `artifact.payload.result ?? artifact.payload` 作为主结果。
- 用户提供的 `lesson-prep-workflow` 样例结果中，`commonMistakes`、`problemSummary`、`knowledgePoints`、`solutionApproach` 字段已经齐全，问题不在接口缺数，而在前端没有把这些字段变成面向老师的阅读路径。

## 4. 问题归纳

- 结果页现在“可看”，但还不是“高效读”
- lesson-prep 已经有专属 renderer，但专属程度只停留在视觉壳和 JSON 拆分，没有进入领域化信息架构
- workflow 之间关注点差异大，仅靠通用 JSON 展开无法保证不同业务结果都突出真正重要的信息
- 如果每个 workflow 都完全手写页面，维护成本会快速上升，且难以保证统一工作台体验

## 5. 用户价值与目标

- 老师进入运行页后，应在首屏快速看到“这题是什么、容易错哪、涉及哪些知识点、推荐怎么讲”
- 重要字段应优先展示，次要或调试字段应后置
- 结果页既要保留统一工作台的一致性，又要允许不同 workflow 展示不同重点
- 原始 JSON 仍应保留，便于排查、对账和后续调试

## 6. 候选方案与技术决策

### 6.1 候选方案 A：统一骨架 + workflow 语义化分区配置/组件

推荐程度：高

内容：

- 继续保留 `ArtifactWorkspace -> registry -> renderer` 总体结构
- 对 lesson-prep 这类 workflow，专属 renderer 不再按“标量/非标量”拆分，而是按“问题总结 / 易错点 / 知识点 / 解题思路 / 其他字段”拆分
- 语义化分区内部继续复用通用卡片组件，避免完全另起一套页面体系
- 未识别字段统一落到“补充信息”区，原始 JSON 折叠区继续保留

原因：

- 与现有注册表机制最一致，变更面最小
- 能满足“每个 workflow 展示重点不同”的核心需求
- 比完全硬编码页面更可控，也比纯通用启发式更能表达业务重点

### 6.2 候选方案 B：继续只做通用 JSON 视图增强

推荐程度：低

内容：

- 不为 workflow 定义语义分区
- 只增强 `SmartJsonValue` 的列表样式、标题文案和折叠逻辑

原因：

- 成本低
- 但无法真正解决“不同 workflow 有不同展示重点”的核心问题

### 6.3 候选方案 C：每个重点 workflow 都独立做整页专属结果视图

推荐程度：中

内容：

- 为 lesson-prep、weather 等 workflow 分别写高定制结果页
- 各 workflow 可拥有完全不同的布局和组件

原因：

- 单个页面效果最好
- 但容易把结果工作台演变成多套页面，维护和一致性成本高

### 6.4 当前推荐决策

- 推荐采用方案 A：统一工作台骨架不变，增强专属 renderer 的“语义化分区能力”
- 对 lesson-prep 优先定义以下首屏顺序：
  - `problemSummary`：作为顶部主摘要
  - `commonMistakes`：作为高优先级警示卡区
  - `knowledgePoints`：作为知识点清单区
  - `solutionApproach`：作为步骤化讲解区
  - 其余字段：进入补充信息区
- 用户已于 2026-04-04 确认本次范围采用方案 A：
  - 第一阶段只实现 `lesson-prep-workflow`
  - 组件与结构需按“后续可推广到其他 workflow”的方向组织
  - 本次不要求同步覆盖其他 workflow 的专属结果页
- 用户已于 2026-04-04 确认语义映射采用方案 C：
  - `lesson-prep` 首版允许基于 workflow key/targetId 做显式字段映射
  - 同时保留少量通用启发式与可复用组件，为后续其他 workflow 抽象打基础
  - 当前阶段不追求完全自动识别所有 workflow 的语义字段
- 用户已于 2026-04-04 确认 `gradeScope` 展示采用方案 C：
  - 首屏仅展示一条精简范围提示
  - `allowedTopics`、`forbiddenTopics`、`validationRules` 等详细内容后置到补充信息区
  - 首屏重点仍保持在题目总结、易错点、知识点与解题思路

## 7. UI/UX 设计建议

基于 `ui-ux-pro-max` 的结果页设计建议如下：

### 7.1 信息层级

- 首屏只放 1 个主摘要和 2-3 个最关键分区，不要把所有字段平铺
- 用“教学结论优先、结构细节后置”的阅读顺序，避免老师在 JSON 块里扫信息
- `commonMistakes` 应使用风险语气和更高视觉对比，避免与普通说明混在一起

### 7.2 版式建议

- 顶部 Hero 摘要：显示题型、年级、问题总结
- 中段双列或单列卡片：
  - 左侧优先 `commonMistakes`
  - 右侧优先 `knowledgePoints`
- 下段步骤流：把 `solutionApproach` 做成编号步骤卡，而不是普通数组
- 首屏范围提示：用一条短提示说明当前结论基于对应年级范围判定
- 底部补充区：展示 `gradeScope`、`draftAnalysis` 中其余结构化信息，以及原始 JSON 折叠区

### 7.3 组件语义建议

- `commonMistakes`：使用告警色块、编号列表、每项 1 张风险卡
- `knowledgePoints`：使用知识点卡片，每项至少显示 `name`、`module`、`reason`
- `solutionApproach`：使用时间线或步骤卡，强调讲题顺序
- `problemSummary`：使用较大字号的摘要卡，不再作为普通文本字段

### 7.4 交互建议

- 首屏默认展开语义卡片，原始 JSON 默认折叠
- 长列表支持折叠/展开，避免 lesson-prep 结果页过长
- 保持移动端单列，桌面端再提升为双列，不依赖 hover 才能理解内容

## 8. 变更范围

### 8.1 会修改的模块

- `apps/web/src/artifact-renderers/renderers/lesson-prep.tsx`
- `apps/web/src/artifact-renderers/common.tsx`
- `apps/web/src/artifact-renderers/registry.tsx`
- 必要时新增结果卡片子组件或 renderer 辅助函数

### 8.2 不会修改的模块

- `apps/api` 的 run 执行、artifact 落库逻辑
- `packages/database/*`
- Mastra Runtime 协议

### 8.3 外部影响面

- `/runs/{runId}` 页面中 lesson-prep 结果的阅读路径会发生明显变化
- 其他 workflow 若未接入专属语义 renderer，仍继续使用现有通用渲染

## 9. Requirements, Constraints & Guidelines

- **REQ-001**：运行页必须继续使用统一 `ArtifactWorkspace` 骨架，不拆成独立业务页。
- **REQ-002**：系统必须允许不同 workflow 对同一类 JSON 结果使用不同的信息优先级和版式。
- **REQ-003**：lesson-prep 结果页必须把 `problemSummary`、`commonMistakes`、`knowledgePoints`、`solutionApproach` 提升为明确分区。
- **REQ-004**：原始 JSON 折叠区必须保留，作为排查和兜底手段。
- **REQ-005**：未命中专属 renderer 的 workflow 必须仍可通过通用 renderer 正常展示。
- **CON-001**：结果渲染扩展必须兼容现有 `registry -> renderer` 注册机制。
- **CON-002**：新增 UI 不得依赖后端改字段名或调整 artifact 契约。
- **GUD-001**：优先做“语义化分区 + 通用卡片复用”，避免为单个 workflow 复制整套页面布局。
- **GUD-002**：列表、步骤、警示信息应有清晰视觉区分，不能继续全部退回 `SmartJsonValue` 的统一样式。

## 10. 风险

- **维护风险**：如果每个 workflow 都直接写一整套专属视图，后续新增 workflow 时成本会持续上升。
- **一致性风险**：如果专属 renderer 完全绕开通用组件，运行页容易失去统一的工作台视觉语言。
- **兼容风险**：如果 lesson-prep 的结果字段未来变化较大，硬编码字段映射需要同步维护。
- **移动端风险**：若 lesson-prep 结果区块过多、层级过深，手机端会出现过长滚动和信息密度失衡。

## 11. Acceptance Criteria

- **AC-001**：Given lesson-prep workflow 返回 `problemSummary`、`commonMistakes`、`knowledgePoints`、`solutionApproach`，When 打开 `/runs/{runId}`，Then 页面首屏能明确看出这四类信息，不再只是 JSON 结构展开。
- **AC-002**：Given `commonMistakes` 为字符串数组，When 展示结果，Then 每条易错点以警示型列表卡呈现，而不是“条目 1/2/3”式通用数组块。
- **AC-003**：Given `knowledgePoints` 为对象数组，When 展示结果，Then 每项至少显式展示知识点名称、所属模块和原因。
- **AC-004**：Given `solutionApproach` 为步骤数组，When 展示结果，Then 页面以编号步骤或时间线样式呈现，而不是普通 pill 或通用嵌套卡。
- **AC-005**：Given workflow 未注册专属 renderer，When 渲染结果，Then 仍保持当前通用结果工作区可用。
- **AC-006**：Given 用户需要排查原始数据，When 展开 artifact 卡底部详情，Then 仍可查看原始 JSON。

## 12. 待澄清

- 当前无新的产品/交互待澄清项；仅剩是否接受本提案并允许进入 Apply 的门控确认。

## 13. 后续实施建议

- 第一步只落 lesson-prep 的语义化结果卡，验证“统一骨架 + 业务分区”模式是否顺手
- 第二步再抽象共用组件，例如风险列表卡、知识点卡、步骤流卡
- 第三步视实际新增 workflow 数量，再决定是否引入更轻量的 renderer 配置层
