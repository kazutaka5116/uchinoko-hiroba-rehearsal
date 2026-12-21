#!/usr/bin/env bash
# コミット前の確認をまとめて実行する：整形・検査・型チェック・API 仕様書の確認・API テスト。
# E2E は遅いので含めない（cd e2e && npm test で別に実行する）。
# 途中で失敗しても最後まで実行し、最後に結果の一覧を出す。失敗が 1 つでもあれば終了コード 1。
#
# 整形の違反は、次のコマンドで直せる：
#   cd backend && ./mvnw spotless:apply
#   cd frontend && npm run format
#   cd e2e && npm run format
set -uo pipefail

cd "$(dirname "$0")"
ROOT_DIR="$(pwd)"

source scripts/container.sh

results=()
failed=0

# step 名前 コマンド...：コマンドを実行し、結果を記録する
step() {
  local name=$1
  shift
  echo
  echo "==> ${name}"
  if "$@"; then
    results+=("OK    ${name}")
  else
    results+=("NG    ${name}")
    failed=1
  fi
}

# 依存パッケージが無ければ入れる
for dir in frontend e2e api-tests; do
  if [ ! -d "$dir/node_modules" ]; then
    echo "==> ${dir} の依存パッケージをインストールします"
    (cd "$dir" && npm install) || exit 1
  fi
done

# バックエンド
step "backend：整形（Spotless）" bash -c "cd backend && ./mvnw -q spotless:check"
step "backend：検査（Checkstyle）" bash -c "cd backend && ./mvnw -q checkstyle:check"

# フロントエンド
step "frontend：整形（Prettier）" npm --prefix frontend run -s format:check
step "frontend：検査（ESLint）" npm --prefix frontend run -s lint
step "frontend：型チェック" npm --prefix frontend run -s typecheck

# E2E のコード（テスト自体は実行しない）
step "e2e：整形（Prettier）" npm --prefix e2e run -s format:check
step "e2e：検査（ESLint）" npm --prefix e2e run -s lint
step "e2e：型チェック" npm --prefix e2e run -s typecheck

# API 仕様書
step "API 仕様書：エンドポイントの抜け" npm --prefix api-tests run -s check-endpoints
step "API 仕様書：lint（Redocly）" npx --yes @redocly/cli lint docs/openapi.yaml

# API テスト（Karate。Testcontainers の PostgreSQL を使うので、コンテナの実行環境が要る）
api_test() {
  (require_engine) || return 1
  (cd "$ROOT_DIR/backend" && ./mvnw -q test)
}
step "API テスト（Karate）" api_test

echo
echo "==> 結果"
printf '  %s\n' "${results[@]}"

if [ "$failed" -ne 0 ]; then
  echo
  echo "失敗した確認があります。上のログを見てください" >&2
  exit 1
fi
echo
echo "すべての確認が通りました"
