#!/usr/bin/env bash
# Applies every migration on a throwaway local PostgreSQL database with a Supabase shim,
# then runs the isolation checks. Usage: PGHOST=/tmp PGPORT=5499 tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
P=(psql -U "${PGUSER:-postgres}" -v ON_ERROR_STOP=1 -q)
"${P[@]}" -c "drop database if exists hub_test" -c "create database hub_test" >/dev/null
for file in tests/db/supabase-shim.sql supabase/migrations/*.sql; do "${P[@]}" -d hub_test -f "$file" >/dev/null; done
"${P[@]}" -d hub_test -f tests/db/operational-projection.test.sql 2>&1 | grep -E 'NOTICE|ERROR' | sed 's/.*NOTICE:  //'
