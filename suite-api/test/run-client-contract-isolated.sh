#!/bin/sh
# Synthetic client/API contract only. Never executes the paused physical gate.
set -eu
cd "$(dirname "$0")/../.."
test -f suite-api/test/arrangement-client.mjs
LVM_QA_SECRET_DIR=$(mktemp -d /tmp/lvm-contract.XXXXXX)
export LVM_QA_SECRET_DIR
project="lvm-contract-$(basename "$LVM_QA_SECRET_DIR" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9-')"
export LVM_QA_IMAGE="$project-api"
compose() { docker compose --project-name "$project" -f suite-api/test/compose.integration.yaml "$@"; }
cleanup() {
  result=$?
  trap - EXIT HUP INT TERM
  set +e
  compose down --remove-orphans
  cleanup_result=$?
  for key in postgres_password api_password rest_password jwt_secret rest_uri; do
    rm -f "$LVM_QA_SECRET_DIR/$key"
  done
  rmdir "$LVM_QA_SECRET_DIR"
  if [ "$result" -eq 0 ]; then result=$cleanup_result; fi
  exit "$result"
}
trap cleanup EXIT HUP INT TERM
umask 077
for key in postgres_password api_password rest_password jwt_secret; do
  openssl rand -hex 32 > "$LVM_QA_SECRET_DIR/$key"
done
printf 'postgres://lvm_rest:%s@postgres:5432/lvm_worship' "$(cat "$LVM_QA_SECRET_DIR/rest_password")" > "$LVM_QA_SECRET_DIR/rest_uri"
chmod 644 "$LVM_QA_SECRET_DIR/"*
compose up -d --wait postgres
for migration in suite-api/schema/*.sql; do
  case "$migration" in *.down.sql) continue ;; esac
  compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 < "$migration" >/dev/null
done
{ printf "ALTER ROLE lvm_api PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/api_password")"; printf "ALTER ROLE lvm_rest PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/rest_password")"; } | compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 >/dev/null
compose build api-off
compose up -d --wait rest api-off
compose run --rm -e LVM_REQUIRE_WORSHIP_CLIENT=1 check test/song-arrangements.integration.mjs
echo 'PASS pinned Worship client against disposable Service API/PostgreSQL; not physical W2 acceptance'
