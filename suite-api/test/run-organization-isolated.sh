#!/bin/sh
# Only synthetic disposable QA. No SSH, production volumes or Android gate.
set -eu
cd "$(dirname "$0")/../.."
LVM_QA_SECRET_DIR=$(mktemp -d /tmp/lvm-m10.XXXXXX)
export LVM_QA_SECRET_DIR
project="lvm-m10-$(basename "$LVM_QA_SECRET_DIR" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9-')"
export LVM_QA_IMAGE="$project-api"
cat > "$LVM_QA_SECRET_DIR/compose.yaml" <<'YAML'
services:
  check:
    volumes:
      - '${LVM_QA_SECRET_DIR}:/qa-output'
YAML
compose() { docker compose --project-name "$project" -f suite-api/test/compose.integration.yaml -f "$LVM_QA_SECRET_DIR/compose.yaml" "$@"; }
preview_pid=''
cleanup() {
 result=$?
 trap - EXIT HUP INT TERM
 set +e
 if [ -n "$preview_pid" ]; then kill "$preview_pid"; fi
 compose down --remove-orphans
 removed=$?
 for key in postgres_password api_password rest_password jwt_secret rest_uri compose.yaml m10-browser.json m10-api-results.json m10-restore-results.json m10.dump; do rm -f "$LVM_QA_SECRET_DIR/$key"; done
 rmdir "$LVM_QA_SECRET_DIR"
 if [ "$result" -eq 0 ]; then result=$removed; fi
 exit "$result"
}
trap cleanup EXIT HUP INT TERM
umask 077
for key in postgres_password api_password rest_password jwt_secret; do openssl rand -hex 32 > "$LVM_QA_SECRET_DIR/$key"; done
printf 'postgres://lvm_rest:%s@postgres:5432/lvm_worship' "$(cat "$LVM_QA_SECRET_DIR/rest_password")" > "$LVM_QA_SECRET_DIR/rest_uri"
chmod 644 "$LVM_QA_SECRET_DIR/"*
compose up -d --wait postgres
for migration in suite-api/schema/*.sql; do
 case "$migration" in *.down.sql) continue ;; esac
 compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 < "$migration" >/dev/null
done
compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 < suite-api/schema/015_organization.down.sql >/dev/null
compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 < suite-api/schema/015_organization.sql >/dev/null
{ printf "ALTER ROLE lvm_api PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/api_password")"; printf "ALTER ROLE lvm_rest PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/rest_password")"; } | compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 >/dev/null
compose build api-off
compose up -d --wait rest api-off
mkdir -p test-results/m10
compose run --rm check test/organization.integration.mjs
compose run --rm check test/church-identity.mjs
cp "$LVM_QA_SECRET_DIR/m10-api-results.json" test-results/m10/api-results.json
LVM_SERVICE_ASSET_BASE=/service/ node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5196 --strictPort > test-results/m10/preview.log 2>&1 &
preview_pid=$!
LVM_M10_API_CONTAINER="$(compose ps -q api-off)" LVM_M10_BROWSER_FIXTURE="$LVM_QA_SECRET_DIR/m10-browser.json" node scripts/verify-organization-ui.mjs
compose exec -T postgres pg_dump -U lvm_owner -d lvm_worship -Fc > "$LVM_QA_SECRET_DIR/m10.dump"
sha256sum "$LVM_QA_SECRET_DIR/m10.dump" | cut -d' ' -f1 > test-results/m10/synthetic-backup.sha256
compose exec -T postgres createdb -U lvm_owner --template=template0 lvm_m10_restored
compose exec -T postgres pg_restore -U lvm_owner -d lvm_m10_restored --exit-on-error < "$LVM_QA_SECRET_DIR/m10.dump"
compose run --rm check test/organization-restore.mjs
cp "$LVM_QA_SECRET_DIR/m10-restore-results.json" test-results/m10/restore-results.json
echo 'PASS M10 disposable QA: API authorization, full browser flow, identity regression and synthetic backup/restore'
