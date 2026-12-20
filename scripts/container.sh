# コンテナの実行環境を選ぶ。Podman があれば Podman、なければ Docker を使う（CI の CodeBuild には Docker しかない）
# 使い方：このファイルを source してから require_engine を呼び、"$ENGINE" compose ... のように使う

if command -v podman >/dev/null 2>&1; then
  ENGINE=podman
  # podman compose が毎回表示する「外部の compose を使います」という案内を消す
  export PODMAN_COMPOSE_WARNING_LOGS=false
else
  ENGINE=docker
fi

require_engine() {
  if ! "$ENGINE" info >/dev/null 2>&1; then
    if [ "$ENGINE" = podman ]; then
      echo "Podman のマシンが起動していません。podman machine start を実行してから、もう一度実行してください" >&2
    else
      echo "Docker が起動していません。Docker を起動してから、もう一度実行してください" >&2
    fi
    exit 1
  fi
  if ! "$ENGINE" compose version >/dev/null 2>&1; then
    echo "$ENGINE compose が使えません。docker-compose を入れてください（例：brew install docker-compose）" >&2
    exit 1
  fi
}
