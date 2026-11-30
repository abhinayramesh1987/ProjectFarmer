#!/usr/bin/env bash
# Demo deploy for the farmer marketplace.
#
# Services this stack needs, all on one machine:
#   Postgres 16, Meilisearch 1.12, the API, the farmer web app, the buyer web app.
# A free host that runs only one web process cannot hold that. GitHub Actions can
# build this file and run scripts/live-check.mjs at no cost. A public URL needs a
# free virtual machine with Docker, such as an Oracle Cloud Always Free Ampere VM.
#
# The demo signs people in with OTP 123456. Do not point a public address at it
# until NODE_ENV=production and DEV_OTP is unset.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
compose=(docker compose -f docker-compose.deploy.yml -p project-farmer-deploy)

export API_PORT="${API_PORT:-4010}"
export FARMER_PORT="${FARMER_PORT:-3010}"
export BUYER_PORT="${BUYER_PORT:-3011}"
export PUBLIC_API_URL="${PUBLIC_API_URL:-http://127.0.0.1:${API_PORT}}"
export FARMER_ORIGIN="${FARMER_ORIGIN:-http://127.0.0.1:${FARMER_PORT}}"
export BUYER_ORIGIN="${BUYER_ORIGIN:-http://127.0.0.1:${BUYER_PORT}}"
export JWT_SECRET="${JWT_SECRET:-dev-secret-change-me}"
export DEV_OTP="${DEV_OTP:-123456}"
export NODE_ENV="${NODE_ENV:-development}"
export SEED_ON_BOOT="${SEED_ON_BOOT:-1}"

cmd="${1:-up}"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required." >&2
  exit 1
fi

case "$cmd" in
  down)
    "${compose[@]}" down
    ;;
  check)
    API_URL="$PUBLIC_API_URL" FARMER_URL="$FARMER_ORIGIN" BUYER_URL="$BUYER_ORIGIN" node scripts/live-check.mjs
    ;;
  up)
    echo "Building the stack. API ${PUBLIC_API_URL}  farmer ${FARMER_ORIGIN}  buyer ${BUYER_ORIGIN}"
    # One image at a time. A parallel BuildKit run has taken the local Docker daemon down.
    for service in api farmer buyer; do
      echo "Building ${service}"
      "${compose[@]}" build "$service"
    done
    "${compose[@]}" up -d
    echo "Waiting for the API to finish seeding"
    ready=0
    for _ in $(seq 1 90); do
      if curl -sf "${PUBLIC_API_URL}/health" >/dev/null; then
        ready=1
        break
      fi
      sleep 2
    done
    if [ "$ready" != 1 ]; then
      echo "API did not become healthy. Recent logs:" >&2
      "${compose[@]}" logs --tail 80 api >&2 || true
      exit 1
    fi
    API_URL="$PUBLIC_API_URL" FARMER_URL="$FARMER_ORIGIN" BUYER_URL="$BUYER_ORIGIN" node scripts/live-check.mjs
    ;;
  *)
    echo "Use: scripts/deploy.sh [up|check|down]" >&2
    exit 1
    ;;
esac
