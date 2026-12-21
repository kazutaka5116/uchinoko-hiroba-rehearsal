#!/usr/bin/env bash
# イメージをビルドして ECR に push し、SSM で EC2 に docker compose up を指示する。
# CI の deploy ジョブから実行する。AWS の権限は、OIDC で引き受けたロール（aws-actions/configure-aws-credentials）のものを使う。
# 必要な環境変数（講師が GitHub のリポジトリの変数に設定する）：
#   AWS_REGION, ECR_BACKEND_REPO, ECR_WEB_REPO, DEPLOY_INSTANCE_ID
set -euo pipefail
cd "$(dirname "$0")/.."

: "${AWS_REGION:?}" "${ECR_BACKEND_REPO:?}" "${ECR_WEB_REPO:?}" "${DEPLOY_INSTANCE_ID:?}"
TAG="${GITHUB_SHA:-$(git rev-parse HEAD)}"
REGISTRY="${ECR_BACKEND_REPO%%/*}"
BACKEND_IMAGE="$ECR_BACKEND_REPO:$TAG"
WEB_IMAGE="$ECR_WEB_REPO:$TAG"

echo "==> ECR にログインします（$REGISTRY）"
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY"

echo "==> イメージをビルドして push します（タグ：$TAG）"
docker build -f deploy/backend.Dockerfile -t "$BACKEND_IMAGE" .
docker build -f deploy/web.Dockerfile -t "$WEB_IMAGE" .
docker push "$BACKEND_IMAGE"
docker push "$WEB_IMAGE"

echo "==> EC2（$DEPLOY_INSTANCE_ID）に起動を指示します"
COMPOSE_B64=$(base64 < deploy/compose.yml | tr -d '\n')
COMMANDS=$(cat <<SCRIPT
set -euo pipefail
mkdir -p /opt/hiroba && cd /opt/hiroba
echo "$COMPOSE_B64" | base64 -d > compose.yml
printf 'BACKEND_IMAGE=%s\nWEB_IMAGE=%s\n' "$BACKEND_IMAGE" "$WEB_IMAGE" > .env
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY"
docker compose pull
docker compose up -d --remove-orphans
docker image prune -f
SCRIPT
)
PARAMS=$(jq -n --arg c "$COMMANDS" '{commands: [$c]}')
COMMAND_ID=$(aws ssm send-command --region "$AWS_REGION" \
  --instance-ids "$DEPLOY_INSTANCE_ID" \
  --document-name AWS-RunShellScript \
  --comment "deploy $TAG" \
  --parameters "$PARAMS" \
  --query Command.CommandId --output text)

# 終わるまで待つ（最大10分）。終わったら、EC2 での出力を表示する
STATUS=InProgress
for _ in $(seq 1 120); do
  STATUS=$(aws ssm get-command-invocation --region "$AWS_REGION" --command-id "$COMMAND_ID" \
    --instance-id "$DEPLOY_INSTANCE_ID" --query Status --output text 2>/dev/null || echo Pending)
  case "$STATUS" in Pending|InProgress|Delayed) sleep 5 ;; *) break ;; esac
done
aws ssm get-command-invocation --region "$AWS_REGION" --command-id "$COMMAND_ID" --instance-id "$DEPLOY_INSTANCE_ID" \
  --query '{Status: Status, Output: StandardOutputContent, Error: StandardErrorContent}' --output json || true
[ "$STATUS" = "Success" ] || { echo "デプロイに失敗しました（$STATUS）" >&2; exit 1; }

echo "==> デプロイしました"
