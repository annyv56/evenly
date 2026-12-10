#!/usr/bin/env bash
# Creates a migration from the diff between the live dev DB and schema.prisma.
# (prisma migrate dev refuses to run in non-interactive shells such as CI/agents.)
set -euo pipefail
name=${1:?usage: new-migration.sh <name>}
dir="prisma/migrations/$(date -u +%Y%m%d%H%M%S)_${name}"
mkdir -p "$dir"
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script > "$dir/migration.sql"
echo "Created $dir — review it, add any hand-written constraints, then run: npx prisma migrate deploy"
