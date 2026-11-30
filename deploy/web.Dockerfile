FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

ARG APP=farmer
ARG NEXT_PUBLIC_API_URL=http://127.0.0.1:4010
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV APP=$APP

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared packages/shared
COPY apps/farmer/package.json apps/farmer/package.json
COPY apps/buyer/package.json apps/buyer/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/mobile/package.json apps/mobile/package.json

RUN pnpm install --frozen-lockfile --filter @farmer/${APP}...

COPY apps/${APP} apps/${APP}

RUN pnpm --filter @farmer/${APP} build

EXPOSE 3000
CMD ["sh", "-c", "pnpm --filter @farmer/${APP} exec next start --hostname 0.0.0.0 --port ${PORT:-3000}"]
