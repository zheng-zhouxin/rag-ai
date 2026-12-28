# RAG AI

当前版本提供注册登录鉴权、按用户隔离的知识库管理，以及文档上传、LangChain 加载与切片、图片文档的豆包多模态理解、豆包多模态嵌入和 PGVector 向量存储。向量检索和知识问答仍为后续版本内容。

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
  ai-engine/          LangChain 文档处理与向量化引擎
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
# 请配置 JWT_SECRET、OPENAI_API_KEY 和 RAG_EMBEDDING_MODEL
pnpm docker:start
pnpm dev
```

- Web：<http://localhost:5173>
- API 健康检查：<http://localhost:3000/api/health>

首次启动 PostgreSQL 时会自动创建 `vector` 扩展和业务表。文档导入按以下阶段执行：

```text
上传存储 -> 图片多模态理解（图片文档） -> LangChain 加载与切片 -> doubao-embedding-vision 向量化 -> chunks.embedding
```

嵌入模型使用火山方舟 OpenAI 兼容接口，通过以下环境变量配置：

```bash
OPENAI_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
OPENAI_API_KEY=replace-with-your-ark-api-key
RAG_EMBEDDING_MODEL=doubao-embedding-vision
RAG_EMBEDDING_TIMEOUT_MS=30000
RAG_VISION_MODEL=doubao-seed-2.1-turbo
RAG_VISION_TIMEOUT_MS=60000
```

注册邮箱验证邮件通过 SMTP 发送，未配置时验证链接会打印在后端日志中：

```bash
APP_URL=http://localhost:5173
SMTP_HOST=smtp.163.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=replace-with-your-smtp-account
SMTP_PASSWORD=replace-with-your-smtp-auth-code
MAIL_FROM_NAME=知识库
```

基础鉴权接口：

- `POST /api/user/register`（注册后发送邮箱验证邮件）
- `GET /api/auth/verify?token=`（邮箱验证，通过后才能登录）
- `POST /api/auth/login`（`account` 可填邮箱或用户名，注册后需先完成邮箱验证）
- `GET /api/currentUser`
- `POST /api/auth/logout`

知识库接口均需要通过 Bearer Token 鉴权，并且只允许访问当前用户自己的数据：

- `GET /api/knowledge-bases`
- `GET /api/knowledge-bases/:id`
- `POST /api/knowledge-bases`
- `PATCH /api/knowledge-bases/:id`
- `DELETE /api/knowledge-bases/:id`

文档接口同样需要 Bearer Token，并校验知识库归属：

- `POST /api/knowledge-bases/:id/documents`
- `POST /api/knowledge-bases/:id/documents/:documentId/process`
- `POST /api/knowledge-bases/:id/documents/:documentId/vectorize`
- `GET /api/knowledge-bases/:id/documents`
- `GET /api/knowledge-bases/:id/chunks`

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
