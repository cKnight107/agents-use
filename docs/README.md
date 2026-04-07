# docs

本目录是仓库的文档主入口，用于沉淀长期规则、项目知识、活跃变更和历史归档。

本仓库默认遵循“先查文档，再做变更”的工作流。涉及实现、重构、接口调整或目录变更时，应先确认这里是否已有对应规则、背景或 change 记录。

## 阅读顺序

推荐按下面顺序进入文档：

1. [`rules/README.md`](./rules/README.md)
   先了解仓库级规则索引。
2. [`rules/project-context.md`](./rules/project-context.md)
   确认工程结构、分层职责和依赖方向。
3. 按任务继续阅读：
   - 代码风格：[`rules/code-style.md`](./rules/code-style.md)
   - TypeScript 约束：[`rules/ts.md`](./rules/ts.md)
   - 安全边界：[`rules/security.md`](./rules/security.md)
   - Mastra 集成规范：[`rules/mastra-development-rules.md`](./rules/mastra-development-rules.md)
4. 若涉及业务背景、术语或历史经验，继续查看 [`knowledge/README.md`](./knowledge/README.md)
5. 若涉及需求或实现变更，继续查看 [`changes/README.md`](./changes/README.md)

## 目录索引

- [`rules/`](./rules/README.md)
  仓库长期生效的工程规则、架构边界与质量约束。
- [`knowledge/`](./knowledge/README.md)
  项目背景、术语、外部系统上下文与踩坑记录。
- [`changes/`](./changes/README.md)
  活跃变更的规格、任务拆解与执行日志。
- [`archives/`](./archives/README.md)
  已完成、已废弃或已被替代的历史文档归档区。
- [`ui/chat/`](./ui/chat/README.md)
  当前对话式工作台的高保真 UI 方案与设计稿说明。

## 使用约定

- 长期规则放进 `rules/`，不要把规则散落到代码注释或提交说明中。
- 背景知识放进 `knowledge/`，只记录事实、约束和经验，不写执行指令。
- 只要涉及行为变化、接口变化、数据结构变化、依赖变化或目录结构变化，优先在 `changes/` 中补齐上下文。
- 已完成且不再活跃维护的文档，整理后移入 `archives/`，避免干扰当前工作区。

## 与 AI Coding 的关系

这个仓库的 AI Coding 流程依赖 `docs/` 提供稳定上下文：

- `rules/` 负责定义围栏
- `knowledge/` 负责补足背景
- `changes/` 负责驱动 SDD（规范驱动开发）执行闭环

如果缺少对应文档，优先补文档，再继续实现。
