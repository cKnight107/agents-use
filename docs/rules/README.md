# 总览

本目录用于沉淀仓库级代码约束、架构边界和质量要求，避免实现偏离项目设计。

## 文件概述
- 当前目录下的每个规则文件都应是默认生效的长期约束
- [code-style.md](./code-style.md): 定义命名、结构、实现风格、注释和质量要求
- [git.md](./git.md): 定义分支检查、提交前编译、禁止自动 push 和 commit message 规范
- [project-context.md](./project-context.md): 定义工程结构、分层职责、依赖方向和核心依赖现状
- [ts.md](./ts.md): 定义 TypeScript 类型边界、导入导出和共享契约规则
- [security.md](./security.md): 定义密钥、鉴权、输入校验、日志和 AI 集成的安全红线
- [mastra-development-rules.md](./mastra-development-rules.md): 定义Mastra开发规范

## 执行原则
- 代码实现必须满足本目录规则，否则视为未完成交付
- 若规则与实现冲突，应先修改规则文档，再调整实现，不允许长期偏离
