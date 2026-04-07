# tasks

## 已完成
- [x] 阅读仓库规则与 `spec-propose`、`ui-ux-pro-max` 技能说明
- [x] 分析 `/runs/{runId}` 页面、`ArtifactWorkspace` 注册表与 `lesson-prep` 专属 renderer 现状
- [x] 查阅已归档需求 `docs/archives/workflow-schema-form-result-fallback/`，确认当前结果工作台的历史边界
- [x] 生成本次提案文档草案

## 待确认
- [x] 用户确认本次范围采用方案 A：先做 `lesson-prep`，同时按可复用方向组织
- [x] 用户确认语义映射采用方案 C：显式映射优先，辅以少量通用启发式
- [x] 用户确认 `gradeScope` 采用方案 C：首屏仅展示精简提示，详细约束后置
- [x] 用户确认是否接受“统一工作台骨架 + workflow 专属语义分区”的推荐方案
- [x] 用户确认提案文档可作为 apply 阶段依据

## 实施任务（确认后执行）
- [ ] 调整 `lesson-prep` 结果 renderer 的信息架构，优先展示 `problemSummary`、`commonMistakes`、`knowledgePoints`、`solutionApproach`
- [ ] 为风险卡、知识点卡、步骤流卡补充可复用的渲染组件
- [ ] 保留原始 JSON 折叠区和通用 renderer 兜底能力
- [ ] 补充 `workflow-artifact-renderers` 相关单测，覆盖专属 renderer 命中和关键字段展示策略
- [ ] 视确认范围决定是否抽象更多 workflow 结果 renderer 辅助层
