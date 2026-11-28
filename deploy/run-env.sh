#!/usr/bin/env bash
# Start the release image for one environment and wait until it is healthy.
# Usage: deploy/run-env.sh <image-ref> <environment> [port]
set -euo pipefail

IMAGE=${1:?usage: run-env.sh <image-ref> <environment> [port]}
ENV_NAME=${2:?usage: run-env.sh <image-ref> <environment> [port]}
PORT=${3:-3000}

case "$ENV_NAME" in
  dev | staging | production) ;;
  *)
    echo "unknown environment: $ENV_NAME (expected dev|staging|production)" >&2
    exit 2
    ;;
esac

docker rm -f "trycicd-$ENV_NAME" >/dev/null 2>&1 || true
docker run -d --name "trycicd-$ENV_NAME" -p "$PORT:3000" \
  -e APP_ENV="$ENV_NAME" \
  -e GIT_COMMIT="${GIT_COMMIT:-unknown}" \
  -e APP_VERSION="${APP_VERSION:-0.0.0}" \
  "$IMAGE"

for _ in $(seq 1 60); do
  if body=$(curl -fsS "http://127.0.0.1:$PORT/api/health" 2>/dev/null); then
    echo "healthy: $body"
    exit 0
  fi
  sleep 1
done

echo "container did not become healthy within 60s" >&2
docker logs "trycicd-$ENV_NAME" >&2 || true
exit 1
