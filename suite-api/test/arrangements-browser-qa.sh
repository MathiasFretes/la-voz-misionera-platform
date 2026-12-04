#!/bin/sh
# Operates only from this disposable source directory, on its own Compose project.
set -eu
cd "$(dirname "$0")/../.."
root=$(pwd -P)
case "$root" in /tmp/lvm-arrangement-browser-qa-????????-????-????-????-????????????/source) ;; *) echo 'Unexpected QA root'; exit 1 ;; esac
export LVM_QA_SECRET_DIR="$root/.qa-secrets"
project="lvm-arrangement-browser-$(basename "$(dirname "$root")" | sed 's/lvm-arrangement-browser-qa-//')"
export LVM_QA_IMAGE="$project-api"
compose() { docker compose --project-name "$project" -f suite-api/test/compose.integration.yaml -f .qa-browser-compose.yaml "$@"; }
cleanup() {
 if [ -f .qa-browser-compose.yaml ]; then compose down --remove-orphans >/dev/null 2>&1; fi
 if [ -d "$LVM_QA_SECRET_DIR" ]; then
  rm -f "$LVM_QA_SECRET_DIR/postgres_password" "$LVM_QA_SECRET_DIR/api_password" "$LVM_QA_SECRET_DIR/rest_password" "$LVM_QA_SECRET_DIR/jwt_secret" "$LVM_QA_SECRET_DIR/rest_uri"
  rmdir "$LVM_QA_SECRET_DIR"
 fi
}
case "${1:-}" in
 cleanup) cleanup; echo 'PASS disposable browser cluster and secrets removed'; exit 0 ;;
 promote)
  case "${2:-}" in ????????-????-????-????-????????????) ;; *) exit 1 ;; esac
  printf '%s' "$2" | grep -Eq '^[a-f0-9-]{36}$'
  compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 -c "UPDATE public.users SET role='admin' WHERE id='$2'" >/dev/null
  exit 0 ;;
 start) ;;
 *) echo 'Use start, promote or cleanup'; exit 1 ;;
esac
test ! -e .qa-browser-compose.yaml
umask 077
mkdir "$LVM_QA_SECRET_DIR"
for key in postgres_password api_password rest_password jwt_secret; do openssl rand -hex 32 > "$LVM_QA_SECRET_DIR/$key"; done
printf 'postgres://lvm_rest:%s@postgres:5432/lvm_worship' "$(cat "$LVM_QA_SECRET_DIR/rest_password")" > "$LVM_QA_SECRET_DIR/rest_uri"
chmod 644 "$LVM_QA_SECRET_DIR/"*
cat > .qa-browser-compose.yaml <<'YAML'
services:
  postgres:
    mem_limit: 512m
    cpus: 1
  rest:
    mem_limit: 256m
    cpus: 1
  api-off:
    mem_limit: 512m
    cpus: 1
    environment:
      LVM_ORIGIN: https://lvm-qa.invalid:5195
      LVM_NATIVE_AUTH_ENABLED: '0'
    ports: ['127.0.0.1::4318']
    networks: [default, qa-front]
networks:
  qa-front: {}
YAML
trap 'result=$?; trap - EXIT HUP INT TERM; cleanup; exit "$result"' EXIT HUP INT TERM
compose up -d --wait postgres >/dev/null
for migration in suite-api/schema/*.sql; do
 case "$migration" in *.down.sql) continue ;; esac
 compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 < "$migration" >/dev/null
done
{ printf "ALTER ROLE lvm_api PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/api_password")"; printf "ALTER ROLE lvm_rest PASSWORD '%s';\n" "$(cat "$LVM_QA_SECRET_DIR/rest_password")"; } | compose exec -T postgres psql -U lvm_owner -d lvm_worship -v ON_ERROR_STOP=1 >/dev/null
compose build api-off > build.log 2>&1
compose up -d --wait rest api-off >/dev/null
port=$(compose port api-off 4318)
case "$port" in 127.0.0.1:[0-9]*) ;; *) printf 'API port is not loopback: %s\n' "$port"; exit 1 ;; esac
test "$(compose exec -T api-off printenv LVM_NATIVE_AUTH_ENABLED)" = '0'
test "$(compose exec -T postgres psql -U lvm_owner -d lvm_worship -Atc 'SELECT count(*) FROM public.users')" = '0'
trap - EXIT HUP INT TERM
printf 'QA_API_PORT=%s\nQA_PROJECT=%s\n' "${port#127.0.0.1:}" "$project"
