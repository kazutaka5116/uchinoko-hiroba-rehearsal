#!/usr/bin/env bash
# 本番と同じ構成（nginx＋バックエンド＋PostgreSQL）を、手元で起動して試す。http://localhost:18088
# 止めるときは：BACKEND_IMAGE=x WEB_IMAGE=x docker compose -p uchinoko-hiroba-local -f deploy/compose.yml down -v
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -f deploy/backend.Dockerfile -t hiroba-backend:local .
docker build -f deploy/web.Dockerfile -t hiroba-web:local .
BACKEND_IMAGE=hiroba-backend:local WEB_IMAGE=hiroba-web:local \
  docker compose -p uchinoko-hiroba-local -f deploy/compose.yml -f deploy/compose.local.yml up -d --wait
echo "起動しました：http://localhost:18088"
