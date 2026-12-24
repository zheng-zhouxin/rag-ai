# RAG AI

工程初始化。工程规范与 Monorepo 布局参照妙码 Docs，技术方向参照 RAG AI raw。

当前版本只提供可运行、可校验的项目底座，不包含知识库、文档解析、向量检索、问答、LangChain 或业务数据库逻辑。

## 技术栈

- pnpm Workspace + Turbo
- React 19 + Vite + TypeScript + Tailwind CSS
- NestJS 11 + TypeScript
- ESLint + Prettier + CSpell
- Commitlint + Commitizen + Husky + lint-staged
- PostgreSQL 16 + pgvector（Docker Compose）

## 目录结构

```text
apps/
  frontend/web/       React Web 应用
  backend/server/     NestJS 服务端
packages/
  contracts/          前后端共享契约预留包
  ui/                 共享 UI 预留包
.devcontainer/        本地基础设施编排
```

## 环境要求

- Node.js 22.12+
- pnpm 11+
- Docker + Docker Compose

## 启动

```bash
pnpm install
cp apps/backend/server/.env.example apps/backend/server/.env
pnpm docker:start
pnpm dev
```

- Web：<http://localhost:5173>
- API 健康检查：<http://localhost:3000/api/health>

## 常用命令

```bash
pnpm dev
pnpm build
pnpm lint
pnpm format:check
pnpm spellcheck
pnpm typecheck
pnpm test
pnpm check
pnpm docker:start
pnpm docker:stop
```

提交信息遵循 Conventional Commits，可使用 `pnpm commit` 进入交互式提交引导。
