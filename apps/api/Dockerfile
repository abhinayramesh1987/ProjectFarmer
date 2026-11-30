FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared packages/shared
COPY apps/api apps/api
COPY apps/farmer/package.json apps/farmer/package.json
COPY apps/buyer/package.json apps/buyer/package.json
COPY apps/mobile/package.json apps/mobile/package.json

RUN pnpm install --frozen-lockfile --filter @farmer/api...

ENV DATABASE_URL=postgresql://farmer:farmer@postgres:5432/farmer
RUN pnpm --filter @farmer/api exec prisma generate

RUN chmod +x /app/apps/api/docker-entrypoint.sh

WORKDIR /app/apps/api
EXPOSE 4000
ENTRYPOINT ["/app/apps/api/docker-entrypoint.sh"]
