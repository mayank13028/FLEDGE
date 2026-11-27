#!/usr/bin/env bash
# Usage: DATABASE_URL=postgres://... ./database/apply.sh [--seed]
# Applies migrations in order (idempotent), optionally followed by the demo seed.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL (e.g. the Render External Database URL)}"
DIR="$(cd "$(dirname "$0")" && pwd)"
for f in "$DIR"/migrations/*.sql; do
  echo "==> $f"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$f"
done
if [[ "${1:-}" == "--seed" ]]; then
  echo "==> seed.sql"
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$DIR/seed.sql"
fi
echo "Done."
