#!/usr/bin/env bash
# Hook スクリプトの共通部品。各スクリプトから source して使う。
#
# 「同じ失敗で 2 回続けて止められたら、人に報告させる」ための状態を、
# セッションごとに .claude/.hook-state/<session_id>/ に置く（git には入れない）。

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
STATE_ROOT="$PROJECT_DIR/.claude/.hook-state"

# 同じ失敗で、何回続けて止められたら人に報告させるか
MAX_SAME_FAILURES=2

# init_hook：標準入力の JSON を HOOK_INPUT に読み、セッションごとの状態ディレクトリを作る
init_hook() {
  HOOK_INPUT=$(cat)
  local session_id
  session_id=$(jq -r '.session_id // "unknown"' <<<"$HOOK_INPUT")
  STATE_DIR="$STATE_ROOT/$session_id"
  mkdir -p "$STATE_DIR"
}

# hash_of 文字列：短いハッシュを返す
hash_of() {
  shasum <<<"$1" | cut -c1-16
}

# record_failure キー 失敗の要約：同じキーで同じ失敗が何回続いたかを数え、その回数を返す
# 失敗の内容が前回と違えば、1 から数え直す
record_failure() {
  local key=$1 signature
  signature=$(hash_of "$2")
  local sig_file="$STATE_DIR/$key.sig" count_file="$STATE_DIR/$key.count"
  local count=1
  if [ -f "$sig_file" ] && [ "$(cat "$sig_file")" = "$signature" ]; then
    count=$(($(cat "$count_file") + 1))
  fi
  echo "$signature" >"$sig_file"
  echo "$count" >"$count_file"
  echo "$count"
}

# clear_failure キー：失敗の記録を消す（通ったとき）
clear_failure() {
  rm -f "$STATE_DIR/$1.sig" "$STATE_DIR/$1.count"
}
