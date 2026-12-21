#!/usr/bin/env bash
# PostToolUse（Edit / Write / MultiEdit）の Hook。
# 編集したファイルを整形し、Linter で検査する。違反があれば exit 2 で内容を Claude に返して直させる。
# 同じファイルで同じ違反が 2 回続いたら、直させずに人へ報告させる。
#
#   backend/**/*.java          → Spotless で整形、Checkstyle で検査
#   frontend/** と e2e/**      → Prettier で整形、JS/TS は ESLint で検査
#   それ以外                    → 何もしない
set -uo pipefail

source "$(dirname "$0")/lib.sh"
init_hook

file=$(jq -r '.tool_input.file_path // empty' <<<"$HOOK_INPUT")
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
  "$PROJECT_DIR"/*) rel=${file#"$PROJECT_DIR"/} ;;
  *) exit 0 ;; # プロジェクトの外のファイルは見ない
esac

output=""
failed=0

case "$rel" in
  backend/*.java)
    cd "$PROJECT_DIR/backend" || exit 0
    # spotlessFiles は絶対パスに一致させる正規表現なので、記号をエスケープする
    pattern=$(sed 's/[]\\.*^$()+?{}|[]/\\&/g' <<<"$file")
    if ! out=$(./mvnw -q spotless:apply -DspotlessFiles="$pattern" 2>&1); then
      output+="[Spotless] 整形できませんでした（構文エラーの可能性があります）"$'\n'"$out"$'\n'
      failed=1
    fi
    if ! out=$(./mvnw -q checkstyle:check -Dcheckstyle.includes="**/$(basename "$file")" 2>&1); then
      # 違反の行（[ERROR] src/.../Foo.java:[行,列] ...）だけを抜き出す。無ければ全体を出す
      violations=$(grep -E '^\[(ERROR|WARN)\] [^ ]+\.java:' <<<"$out" || true)
      output+="[Checkstyle] 違反があります（ルール：backend/config/checkstyle.xml）"$'\n'"${violations:-$out}"$'\n'
      failed=1
    fi
    ;;
  frontend/* | e2e/*)
    dir=${rel%%/*}
    cd "$PROJECT_DIR/$dir" || exit 0
    [ -d node_modules ] || exit 0 # 依存パッケージが未インストールなら何もしない
    target=${rel#"$dir"/}
    if ! out=$(npx --no-install prettier --write --ignore-unknown --log-level warn "$target" 2>&1); then
      output+="[Prettier] 整形できませんでした（構文エラーの可能性があります）"$'\n'"$out"$'\n'
      failed=1
    fi
    case "$target" in
      *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs)
        if ! out=$(npx --no-install eslint --max-warnings 0 --no-warn-ignored "$target" 2>&1); then
          output+="[ESLint] 違反があります（ルール：$dir/eslint.config.js）"$'\n'"$out"$'\n'
          failed=1
        fi
        ;;
    esac
    ;;
  *)
    exit 0
    ;;
esac

key="lint-$(hash_of "$rel")"

if [ "$failed" -eq 0 ]; then
  clear_failure "$key"
  exit 0
fi

count=$(record_failure "$key" "$output")
if [ "$count" -ge "$MAX_SAME_FAILURES" ]; then
  cat >&2 <<EOF
${rel} で、同じ違反が ${count} 回続きました。これ以上は直そうとせず、作業を止めて、
違反の内容・試したこと・考えられる原因を人に報告し、判断を仰いでください。

${output}
EOF
else
  cat >&2 <<EOF
${rel} を整形・検査したところ、違反がありました。直してください。

${output}
EOF
fi
exit 2
