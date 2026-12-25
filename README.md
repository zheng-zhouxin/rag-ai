# RAG AI

当前版本提供项目底座、基础注册登录鉴权和按用户隔离的知识库管理。文档管理已建立知识库上下文入口，文档上传、解析、向量检索、问答和 LangChain 业务逻辑仍为后续版本内容。

## 技术栈

- pnpm Workspace + Turbo
- React 19 + Vite + TypeScript + Tailwind CSS
- NestJS 11 + TypeORM + JWT
- ESLint + Prettier + CSpell
- Commitlint + Commitizen + Husky + lint-staged
- PostgreSQL 18 + pgvector（Docker Compose）

## 目录结构

```text
apps/
  frontend/web/       React Web 应用
  backend/server/     NestJS 服务端
packages/
  contracts/          前后端共享接口契约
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
# 请修改 apps/backend/server/.env 中的 JWT_SECRET
pnpm docker:start
pnpm dev
```

- Web：<http://localhost:5173>
- API 健康检查：<http://localhost:3000/api/health>

首次启动 PostgreSQL 时会自动创建 `vector` 扩展、用户表和知识库表。基础鉴权接口：

- `POST /api/user/register`
- `POST /api/auth/login`
- `GET /api/currentUser`
- `POST /api/auth/logout`

知识库接口均需要通过 Bearer Token 鉴权，并且只允许访问当前用户自己的数据：

- `GET /api/knowledge-bases`
- `GET /api/knowledge-bases/:id`
- `POST /api/knowledge-bases`
- `PATCH /api/knowledge-bases/:id`
- `DELETE /api/knowledge-bases/:id`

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
