#!/usr/bin/env bash
# Stop の Hook。作業を終える前に、ファイルに変更があれば ./check.sh を実行する。
# 失敗したら、止めて（decision: block）作業を続けさせる。
# 同じ失敗で 2 回続けて止めたら、それ以上は直させず、人に報告させてから終える。
#
# 「変更があるか」は git の作業ツリーで見る。前回 check.sh が通った時点から何も変わっていなければ、
# API テストを毎回回さないよう、実行しない。
set -uo pipefail

source "$(dirname "$0")/lib.sh"
init_hook

cd "$PROJECT_DIR" || exit 0

KEY=check
GAVE_UP_FILE="$STATE_DIR/$KEY.gave-up"
PASSED_FILE="$STATE_ROOT/check-passed.fingerprint"
LOG_FILE="$STATE_DIR/check.log"

# block 理由：止めて、理由を Claude に返す
block() {
  jq -n --arg reason "$1" --arg msg "${2:-}" \
    '{decision: "block", reason: $reason} + (if $msg == "" then {} else {systemMessage: $msg} end)'
  exit 0
}

# 前回、人への報告を指示した後なら、そのまま終える（もう止めない）
if [ -f "$GAVE_UP_FILE" ]; then
  rm -f "$GAVE_UP_FILE"
  clear_failure "$KEY"
  exit 0
fi

# 変更が無ければ何もしない
changes=$(git status --porcelain)
[ -n "$changes" ] || exit 0

# 作業ツリーの指紋（HEAD・差分・未追跡ファイルの中身）
fingerprint=$(
  {
    git rev-parse HEAD
    echo "$changes"
    git diff HEAD --binary
    git ls-files --others --exclude-standard -z | xargs -0 shasum 2>/dev/null
  } | shasum | cut -c1-40
)
if [ -f "$PASSED_FILE" ] && [ "$(cat "$PASSED_FILE")" = "$fingerprint" ]; then
  exit 0 # 前回通ったときから変わっていない
fi

if ./check.sh >"$LOG_FILE" 2>&1; then
  echo "$fingerprint" >"$PASSED_FILE"
  clear_failure "$KEY"
  exit 0
fi

# 失敗した確認の名前（check.sh の結果一覧の NG 行）
ng_names=$(sed -n 's/^  NG    //p' "$LOG_FILE")
if [ -z "$ng_names" ]; then
  # 結果一覧まで行かずに落ちた（依存パッケージのインストール失敗など）
  summary="check.sh が途中で失敗しました"
  details=$(tail -n 60 "$LOG_FILE")
else
  summary=$(sed 's/^/- /' <<<"$ng_names")
  # NG になった確認のログだけを、確認ごとに最大 60 行で抜き出す
  details=$(
    awk -v names="$ng_names" '
      BEGIN { n = split(names, list, "\n"); for (i = 1; i <= n; i++) ng[list[i]] = 1 }
      /^==> / { name = substr($0, 5); show = (name in ng); lines = 0; if (show) print ""; }
      show && lines < 60 { print; lines++ }
    ' "$LOG_FILE"
  )
fi

rel_log=${LOG_FILE#"$PROJECT_DIR"/}
count=$(record_failure "$KEY" "$summary")

if [ "$count" -ge "$MAX_SAME_FAILURES" ]; then
  touch "$GAVE_UP_FILE"
  block "./check.sh が、同じ失敗で ${count} 回続けて通りませんでした。これ以上は直そうとせず、作業を止めてください。
失敗した確認・試したこと・考えられる原因をまとめて人に報告し、判断を仰いでください（報告の後は、そのまま終えられます）。

失敗した確認：
${summary}

ログ全体：${rel_log}
${details}" "check.sh が同じ失敗で ${count} 回続けて通らなかったため、自動での修正を止めました（ログ：${rel_log}）"
fi

block "作業を終える前に ./check.sh を実行したところ、失敗しました。原因を調べて直し、作業を続けてください。
（整形の違反は cd backend && ./mvnw spotless:apply、cd frontend && npm run format、cd e2e && npm run format で直せます）

失敗した確認：
${summary}

ログ全体：${rel_log}
${details}"
