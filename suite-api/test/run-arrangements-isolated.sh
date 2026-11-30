#!/bin/sh
# Own PostgreSQL container only: no network, host ports, persistent volumes or external DB input.
set -eu
cd "$(dirname "$0")/../.."
project="lvm-arrangements-qa-$(date +%s)-$$"
cleanup() { result=$?; trap - EXIT HUP INT TERM; docker rm -f "$project" >/dev/null 2>&1 || true; exit "$result"; }
trap cleanup EXIT HUP INT TERM
docker run -d --name "$project" --network none --memory 512m --cpus 1 --read-only \
 --tmpfs /var/lib/postgresql/data --tmpfs /var/run/postgresql --tmpfs /tmp \
 -e POSTGRES_USER=lvm_owner -e POSTGRES_DB=lvm_qa -e POSTGRES_HOST_AUTH_METHOD=trust \
 postgres:17-alpine@sha256:526f86d93c6ea08fd3f1fe5605650cacc781b2c6013169a0ad8f42c7d3d84f32 >/dev/null
ready=0
while ! docker exec "$project" pg_isready -U lvm_owner -d lvm_qa >/dev/null 2>&1; do
 ready=$((ready+1)); if [ "$ready" -gt 30 ]; then docker logs "$project"; exit 1; fi; sleep 1
done
sql() { docker exec -i "$project" psql -U lvm_owner -d lvm_qa -v ON_ERROR_STOP=1 "$@"; }
for migration in suite-api/schema/*.sql; do
 case "$migration" in *.down.sql) continue ;; esac
 sql < "$migration" >/dev/null
done
sql < suite-api/test/song-arrangements.sql
sql < suite-api/schema/014_song_arrangements.down.sql >/dev/null
sql < suite-api/schema/014_song_arrangements.sql >/dev/null
sql < suite-api/test/song-arrangements.sql >/dev/null
# A populated capability must refuse rollback without deleting its history.
sed 's/^ROLLBACK;$/COMMIT;/' suite-api/test/song-arrangements.sql | sql >/dev/null
if sql < suite-api/schema/014_song_arrangements.down.sql >/dev/null 2>&1; then echo 'FAIL: populated rollback accepted'; exit 1; fi
sql -Atc "SELECT CASE WHEN (SELECT count(*) FROM private.song_arrangement_versions)=2 AND (SELECT count(*) FROM private.worship_arrangement_occurrences)=4 THEN 'PASS: populated rollback retained versions/provenance' ELSE 'FAIL: history missing' END" | grep '^PASS:'
echo 'PASS: arrangement versions, permissions, occurrence snapshots, immutable history, replay, conflict, audit rollback and migration rollback/reapply'
