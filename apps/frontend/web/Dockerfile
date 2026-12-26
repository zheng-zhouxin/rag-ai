# 在仓库根目录执行 docker build -f apps/frontend/web/Dockerfile -t zzx-rag-ai-web .
FROM node:22-bookworm-slim AS build
ARG NPM_REGISTRY=https://registry.npmmirror.com
ENV COREPACK_NPM_REGISTRY=${NPM_REGISTRY} HUSKY=0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm --version

# 与 server 共用 pnpm 缓存，源码变更时复用依赖层。
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/frontend/web/package.json ./apps/frontend/web/
ENV CI=true
# 仅在锁文件已由可信 CI 校验时，才传入 --build-arg TRUST_LOCKFILE=true。
ARG TRUST_LOCKFILE=false
RUN --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm \
    --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @zzx-rag-ai/web... install --frozen-lockfile \
      --registry="$NPM_REGISTRY" --store-dir=/pnpm/store --network-concurrency=8 \
      --trust-lockfile="$TRUST_LOCKFILE"

COPY tsconfig.json tsconfig.server.json tsconfig.client.json ./
COPY packages/contracts ./packages/contracts
COPY apps/frontend/web ./apps/frontend/web
RUN pnpm --filter @zzx-rag-ai/web... run build

FROM caddy:alpine AS runtime
COPY --from=build /app/apps/frontend/web/dist /usr/share/caddy
COPY apps/frontend/web/Caddyfile /etc/caddy/Caddyfile
RUN caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
EXPOSE 80 443
