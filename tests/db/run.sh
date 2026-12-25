#!/usr/bin/env bash
# The database security tests, on an empty Postgres. Usage: DATABASE_URL=postgres://... npm run test:db
set -euo pipefail
cd "$(dirname "$0")/../.."
run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -t -f "$1" > /dev/null; }
run tests/db/setup.sql
for f in supabase/migrations/*.sql; do run "$f"; done
for f in tests/db/rls*.sql; do run "$f"; echo "ok  $f"; done
