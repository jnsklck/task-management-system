#!/bin/sh
set -eu

export COMPOSE_PROJECT_NAME="productivitypad-test-$$"
export COMPOSE_FILE=tests/compose.yaml
export TEST_PORT=${TEST_PORT:-43139}
export TEST_ORIGIN="https://localhost:$TEST_PORT"
export BETTER_AUTH_SECRET=$(openssl rand -hex 32)
certs=$(mktemp -d)
cleanup() {
  rm -f "$certs/cert" "$certs/key"
  rmdir "$certs"
  docker compose down --volumes
  docker image rm "$COMPOSE_PROJECT_NAME:test" >/dev/null || true
}
trap cleanup EXIT

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 1 \
  -subj '/CN=localhost' -keyout "$certs/key" -out "$certs/cert"
NITRO_SSL_CERT=$(cat "$certs/cert")
NITRO_SSL_KEY=$(cat "$certs/key")
export NITRO_SSL_CERT NITRO_SSL_KEY

docker build -t "$COMPOSE_PROJECT_NAME:test" .
docker compose pull --policy missing db
docker compose up -d app
curl --insecure --retry 10 --retry-all-errors --retry-delay 1 --max-time 3 \
  --fail --silent --show-error "$TEST_ORIGIN/" >/dev/null
npx playwright test "$@"
