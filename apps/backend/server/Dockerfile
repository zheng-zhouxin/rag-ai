# 在仓库根目录执行 docker build -f apps/backend/server/Dockerfile -t zzx-rag-ai-server .
FROM node:22-bookworm-slim AS workspace
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV COREPACK_NPM_REGISTRY=${NPM_REGISTRY} HUSKY=0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm --version
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/ai-engine/package.json ./packages/ai-engine/
COPY apps/backend/server/package.json ./apps/backend/server/

# 只安装后端依赖，源码变化时复用整个安装层。
FROM workspace AS deps
# 仅在锁文件已由可信 CI 校验时，才传入 --build-arg TRUST_LOCKFILE=true。
ENV CI=true
ARG TRUST_LOCKFILE=false
# 同一次挂载内完成两次安装，避免缓存被回收后离线安装失败。
RUN --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    cp -a /app /prod && \
    pnpm --filter @zzx-rag-ai/server... install --frozen-lockfile \
      --registry="$NPM_REGISTRY" --store-dir=/pnpm/store --network-concurrency=8 \
      --trust-lockfile="$TRUST_LOCKFILE" && \
    cd /prod && \
    pnpm --filter @zzx-rag-ai/server... install --prod --offline --trust-lockfile \
      --frozen-lockfile --ignore-scripts --registry="$NPM_REGISTRY" --store-dir=/pnpm/store

FROM deps AS build
COPY tsconfig.json tsconfig.server.json ./
COPY packages/contracts ./packages/contracts
COPY packages/ai-engine ./packages/ai-engine
COPY apps/backend/server/tsconfig.json ./apps/backend/server/
COPY apps/backend/server/src ./apps/backend/server/src
RUN pnpm --filter @zzx-rag-ai/server... run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /prod/ ./
COPY --from=build /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build /app/packages/ai-engine/dist ./packages/ai-engine/dist
COPY --from=build /app/apps/backend/server/dist ./apps/backend/server/dist
WORKDIR /app/apps/backend/server
RUN mkdir -p .data/uploads && chown node:node .data/uploads
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
