# @agents-use/database

产品域数据库基线包，负责维护 Prisma schema、首批迁移文件与最小仓储层实现。

## 当前范围

- `prisma/schema.prisma`: 产品域 Prisma 数据模型
- `prisma/migrations/*`: 可重复执行的迁移基线
- `src/`: schema 路径辅助、记录映射、Prisma 适配与基础仓储

## 环境变量

- `DATABASE_URL`: PostgreSQL 连接串

推荐在 [packages/database/.env.example](/Users/chenkai/Dev/code/agents-use/packages/database/.env.example) 基础上提供本地 `.env`，`prisma.config.ts` 会按“仓库根目录 `.env` -> 数据库包目录 `.env`”的顺序加载，后者优先级更高。

当前 `P1-01` 已补充：

- `createPrismaProductDomainDatabase()`: Prisma 到产品域仓储接口的适配层
- `createPrismaProductDomainRepository()`: 供 Product API 直接复用的仓储构造函数
- `upsertAgentEntry()`: 支持把 Mastra 返回的 agent 同步为产品域 `agent_entries`
- Prisma Client 生成到 `src/generated/client`，避免工作区默认输出解析异常

## 常用命令

- `pnpm --filter @agents-use/database prisma:generate`
- `pnpm --filter @agents-use/database prisma:migrate:deploy`
- `pnpm --filter @agents-use/database prisma:validate`
