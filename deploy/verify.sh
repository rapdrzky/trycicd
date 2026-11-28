#!/usr/bin/env bash
# Verify a running deployment reports the expected environment and SHA.
# Usage: deploy/verify.sh <environment> <expected-git-sha> [port]
set -euo pipefail

ENV_NAME=${1:?usage: verify.sh <environment> <expected-git-sha> [port]}
SHA=${2:?usage: verify.sh <environment> <expected-git-sha> [port]}
PORT=${3:-3000}

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

body=$(curl -fsS "http://127.0.0.1:$PORT/api/health")
echo "health: $body"

printf '%s' "$body" | EXPECTED_ENV="$ENV_NAME" EXPECTED_SHA="$SHA" node "$here/assert-health.mjs"
