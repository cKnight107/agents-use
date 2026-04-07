# tasks

## 已完成

- [x] 阅读仓库规则与工程上下文，确认 propose 阶段约束
- [x] 分析 workflow 详情页、schema 同步链路、运行结果回填与结果渲染现状
- [x] 使用 Mastra OpenAPI 与官方文档核对 workflow detail、start、run detail 的能力边界
- [x] 完成关键需求澄清
  - [x] 输入侧采用基于 `agent_entries.input_schema` 的通用 schema 表单方案
  - [x] 结果侧采用统一结果工作区，默认展示通用 JSON/卡片与步骤轨迹
- [x] 用户确认 `docs/changes/templates/workflow-schema-form-result-fallback/spec.md` 可以作为 apply 阶段依据
- [x] 用户确认允许进入实现阶段
- [x] 设计并实现 Runtime schema 规范化逻辑，支持识别 `{\"json\": {...}}` 等可预期包装层
- [x] 重构 `apps/web/src/entry-form-schema.ts`，支持递归对象建模与局部 JSON 回退
- [x] 更新 `apps/web/src/entry-execution-form.tsx`，支持嵌套字段渲染与复杂节点子编辑器
- [x] 保持 `detailConfig.formSchema` 覆盖能力，并明确与 Runtime schema 的 merge 规则
- [x] 补充前端测试，覆盖当前数学 workflow 样例、局部 JSON 回退和默认值组装
- [x] 补充后端测试，覆盖 schema 规范化与 `POST /api/runs` 输入校验一致性
- [x] 评估并增强通用结果工作区布局，但不新增业务专属 renderer
- [x] 回归现有 workflow 专属 renderer 匹配逻辑，避免天气/教学等已注册卡片被误伤
- [x] 修复 workflow run detail 查询误带 `fields=status` 导致的 Runtime 参数校验失败
- [x] 修复 workflow 执行链误用 `start()` 导致 run 过早落库，对齐 Mastra Studio 的 `create-run -> stream -> run detail` 语义
- [x] 修复 workflow `stream` 默认携带 `perStep: true` 导致多步流程首步后误入 `paused`

## 待验证

- [x] Apply 阶段用真实 Mastra workflow detail 响应样本复核 `{\"json\": {...}}` 包装层假设

## 风险前置项

- [ ] 若真实 runtime 样本证明 `inputData` 必须带包装层，则需要回到 spec 更新输入契约
- [x] 已明确一期局部 JSON 回退范围：分支 schema、动态对象、无固定属性对象和非字符串数组节点进入 JSON 子编辑器
