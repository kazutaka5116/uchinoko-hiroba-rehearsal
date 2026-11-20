#!/usr/bin/env bash
# DB・バックエンド・フロントエンドをまとめて起動する。Ctrl+C でバックエンドとフロントエンドを止める（DB は動かしたまま）
set -euo pipefail

cd "$(dirname "$0")"

if ! docker info >/dev/null 2>&1; then
  echo "Docker が起動していません。Docker Desktop などを起動してから、もう一度実行してください" >&2
  exit 1
fi

echo "==> DB を起動します"
docker compose up -d --wait db

if [ ! -d frontend/node_modules ]; then
  echo "==> フロントエンドの依存パッケージをインストールします"
  (cd frontend && npm install)
fi

# 指定したプロセスの子孫を（子から先に）すべて止める
kill_descendants() {
  local child
  for child in $(pgrep -P "$1"); do
    kill_descendants "$child"
    kill -TERM "$child" 2>/dev/null || true
  done
}

cleanup() {
  trap - INT TERM EXIT
  echo
  echo "==> バックエンドとフロントエンドを停止します"
  # このスクリプトから起動したプロセス（mvnw / java / npm / vite）をまとめて止める
  kill_descendants $$
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

echo "==> バックエンドを起動します（http://localhost:8080）"
(cd backend && exec ./mvnw -q spring-boot:run) 2>&1 | sed -u 's/^/[backend]  /' &
backend_pid=$!

echo "==> フロントエンドを起動します（http://localhost:5173）"
(cd frontend && exec npm run dev) 2>&1 | sed -u 's/^/[frontend] /' &
frontend_pid=$!

# どちらかが終了したら、もう片方も止める（macOS 標準の bash 3.2 は wait -n が無いのでポーリングする）
while kill -0 "$backend_pid" 2>/dev/null && kill -0 "$frontend_pid" 2>/dev/null; do
  sleep 1
done
