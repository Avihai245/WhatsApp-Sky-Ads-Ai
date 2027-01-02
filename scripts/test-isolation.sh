#!/usr/bin/env bash
# Proves that one business cannot reach another's data, in the database and
# through the running app. Starts a local Supabase and a production build of
# the app, runs tests/isolation against them, and stops the app again.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT=${ISOLATION_PORT:-3100}
SUPABASE="npx -y supabase@2.113.0"

$SUPABASE status >/dev/null 2>&1 || $SUPABASE start \
  -x studio,imgproxy,edge-runtime,logflare,vector,postgres-meta,supavisor,mailpit >/dev/null

eval "$($SUPABASE status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"

export ISOLATION_SUPABASE_URL=$API_URL ISOLATION_ANON_KEY=$ANON_KEY
export ISOLATION_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
export ISOLATION_APP_URL=http://127.0.0.1:$PORT
export NEXT_PUBLIC_SUPABASE_URL=$API_URL NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY
export SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
export NEXT_PUBLIC_SITE_URL=$ISOLATION_APP_URL
export ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000
export META_APP_SECRET=isolation-test JOBS_SECRET=isolation-test NEXT_TELEMETRY_DISABLED=1

if curl -s -o /dev/null "$ISOLATION_APP_URL"; then
  echo "Port $PORT is in use, so this would test some other app. Set ISOLATION_PORT." >&2
  exit 1
fi

npm run build
node node_modules/next/dist/bin/next start -p "$PORT" >"${TMPDIR:-/tmp}/isolation-app.log" 2>&1 &
app=$!
trap 'kill $app 2>/dev/null || true' EXIT
for _ in $(seq 60); do
  curl -sf -o /dev/null "$ISOLATION_APP_URL/login" && break
  kill -0 $app 2>/dev/null || { cat "${TMPDIR:-/tmp}/isolation-app.log"; exit 1; }
  sleep 0.5
done

npx vitest run -c vitest.isolation.config.ts "$@"
