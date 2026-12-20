#!/usr/bin/env bash
# E2E テスト専用の DB・バックエンド・フロントエンドを起動し、Cucumber を実行して、最後に全部止める。
# 開発用の環境（5432 / 8080 / 5173）とはポートを分けているので、./dev.sh と同時に動かせる。
# 引数はそのまま cucumber-js に渡す。例：./run.sh features/auth.feature  /  ./run.sh --tags @wip
set -euo pipefail

cd "$(dirname "$0")"
E2E_DIR="$(pwd)"
ROOT_DIR="$(cd .. && pwd)"
TMP_DIR="$E2E_DIR/.tmp"

DB_PORT=15432
BACKEND_PORT=18081
FRONTEND_PORT=15173

export BASE_URL="http://localhost:$FRONTEND_PORT"
export DATABASE_URL="postgres://hiroba:hiroba@localhost:$DB_PORT/hiroba"
export SEED_SQL="$TMP_DIR/seed.sql"

if ! docker info >/dev/null 2>&1; then
  echo "Docker が起動していません。Docker Desktop などを起動してから、もう一度実行してください" >&2
  exit 1
fi

for port in $DB_PORT $BACKEND_PORT $FRONTEND_PORT; do
  if lsof -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "ポート ${port} が使われています。E2E 環境が残っていないか確認してください" >&2
    exit 1
  fi
done

rm -rf "$TMP_DIR"
mkdir -p "$TMP_DIR/uploads"

[ -d node_modules ] || npm install
[ -d "$ROOT_DIR/frontend/node_modules" ] || (cd "$ROOT_DIR/frontend" && npm install)
# Playwright は、インストール済みの Google Chrome があればそれを使い、無ければ同梱の Chromium を使う
if [ -z "${E2E_BROWSER_CHANNEL:-}" ] && [ ! -d "/Applications/Google Chrome.app" ]; then
  export E2E_BROWSER_CHANNEL=chromium
fi
if [ "${E2E_BROWSER_CHANNEL:-}" = "chromium" ]; then
  npx playwright install chromium
fi

kill_descendants() {
  local child
  for child in $(pgrep -P "$1"); do
    kill_descendants "$child"
    kill -TERM "$child" 2>/dev/null || true
  done
}

cleanup() {
  trap - INT TERM EXIT
  echo "==> E2E 環境を停止します"
  kill_descendants $$
  wait 2>/dev/null || true
  docker compose down >/dev/null 2>&1 || true
}
trap cleanup INT TERM EXIT

echo "==> DB を起動します（:${DB_PORT}）"
docker compose up -d --wait db

echo "==> バックエンドを起動します（:${BACKEND_PORT}、ログ：e2e/.tmp/backend.log）"
(
  cd "$ROOT_DIR/backend"
  exec ./mvnw -q spring-boot:run -Dspring-boot.run.arguments="--server.port=$BACKEND_PORT --spring.datasource.url=jdbc:postgresql://localhost:$DB_PORT/hiroba --app.upload-dir=$TMP_DIR/uploads"
) >"$TMP_DIR/backend.log" 2>&1 &
backend_pid=$!

echo "==> フロントエンドを起動します（:${FRONTEND_PORT}、ログ：e2e/.tmp/frontend.log）"
(
  cd "$ROOT_DIR/frontend"
  API_URL="http://localhost:$BACKEND_PORT" exec npx vite --port "$FRONTEND_PORT" --strictPort
) >"$TMP_DIR/frontend.log" 2>&1 &

# サンプルデータの投入は起動直後に行われるので、サンプルアカウントでログインできるまで待つ
echo "==> サンプルデータの投入を待ちます"
for _ in $(seq 1 120); do
  if ! kill -0 "$backend_pid" 2>/dev/null; then
    echo "バックエンドが起動できませんでした。e2e/.tmp/backend.log を確認してください" >&2
    exit 1
  fi
  status=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d '{"email":"hana@example.com","password":"password123"}' \
    "http://localhost:$BACKEND_PORT/api/auth/login" || true)
  [ "$status" = "200" ] && break
  sleep 1
done
if [ "$status" != "200" ]; then
  echo "サンプルデータの投入を確認できませんでした。e2e/.tmp/backend.log を確認してください" >&2
  exit 1
fi

# フロントエンドの画面と、フロントエンド経由の API（Vite のプロキシ）の両方が使えるまで待つ
for _ in $(seq 1 60); do
  page=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/" || true)
  proxy=$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d '{"email":"hana@example.com","password":"password123"}' "$BASE_URL/api/auth/login" || true)
  [ "$page" = "200" ] && [ "$proxy" = "200" ] && break
  sleep 1
done
if [ "$page" != "200" ] || [ "$proxy" != "200" ]; then
  echo "フロントエンドを確認できませんでした。e2e/.tmp/frontend.log を確認してください" >&2
  exit 1
fi

# 各シナリオの前にこの状態へ戻すため、サンプルデータ投入直後の DB をダンプしておく
docker compose exec -T db pg_dump -U hiroba --data-only --inserts --exclude-table=flyway_schema_history hiroba \
  >"$SEED_SQL"

echo "==> Cucumber を実行します"
set +e
NODE_OPTIONS="--import tsx" npx cucumber-js "$@"
result=$?
set -e
echo "レポート：e2e/reports/cucumber-report.html"
exit $result
