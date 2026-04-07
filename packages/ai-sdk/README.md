# packages/ai-sdk

该目录用于封装产品与 Mastra Runtime 的集成层，包括：

- 流式事件转换
- 运行时访问适配器
- 与 AI SDK 兼容的数据桥接能力

当前已补充 `P0-07 Mastra 接入封装与连通性验证` 的最小实现，包括：

- `createMastraGateway()` 统一接入入口
- `agent/workflow` 两类目标到 Runtime 路径的映射
- 受控身份头与受控 Runtime Token 的透传
- Runtime 401/403、404、超时与未知异常的标准化错误归一化
- 面向最小 probe 的连通性检查能力 `checkConnectivity()`
