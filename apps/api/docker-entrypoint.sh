#!/bin/sh
set -eu

cd /app/apps/api

echo "waiting for Postgres"
ready=0
i=0
while [ "$i" -lt 60 ]; do
  if node --input-type=module -e 'import { PrismaClient } from "@prisma/client"; const prisma = new PrismaClient(); await prisma.$queryRawUnsafe("SELECT 1"); await prisma.$disconnect();'; then
    ready=1
    break
  fi
  i=$((i + 1))
  sleep 2
done
if [ "$ready" != 1 ]; then
  echo "Postgres did not become ready" >&2
  exit 1
fi

pnpm exec prisma db push --skip-generate

echo "waiting for Meilisearch"
ready=0
i=0
while [ "$i" -lt 60 ]; do
  if node --input-type=module -e 'const response = await fetch(process.env.MEILI_HOST + "/health"); if (!response.ok) process.exit(1);'; then
    ready=1
    break
  fi
  i=$((i + 1))
  sleep 2
done
if [ "$ready" != 1 ]; then
  echo "Meilisearch did not become ready" >&2
  exit 1
fi

if [ "${SEED_ON_BOOT:-0}" = "1" ]; then
  echo "seeding catalog, prices, demands, and search"
  node --import tsx src/seed/run.ts
fi

echo "starting API"
exec node --import tsx src/index.ts
