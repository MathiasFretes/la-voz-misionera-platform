import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import pg from 'pg'
assert.equal(process.env.LVM_TEST_URL, 'http://api-off:4318')
const fixture = JSON.parse(
  await readFile('/qa-output/m10-browser.json', 'utf8'),
)
assert.equal(fixture.qa, true)
const password = (
  await readFile('/run/secrets/postgres_password', 'utf8')
).trim()
const tables = [
  'public.users',
  'private.credentials',
  'private.auth_sessions',
  'private.identity_audit',
  'private.churches',
  'private.church_memberships',
  'private.annexes',
  'private.annex_memberships',
  'private.organization_ministries',
  'private.organization_teams',
  'private.organization_team_members',
  'private.organization_history',
  'private.organization_operations',
  'private.migrations',
]
const results = []
for (const database of ['lvm_worship', 'lvm_m10_restored']) {
  const pool = new pg.Pool({
    host: 'postgres',
    user: 'lvm_owner',
    password,
    database,
  })
  try {
    const fingerprints = {}
    for (const table of tables)
      fingerprints[table] = (
        await pool.query(
          `SELECT count(*)::int AS count,md5(coalesce(jsonb_agg(j ORDER BY j::text)::text,'[]')) AS digest FROM (SELECT to_jsonb(t) j FROM ${table} t) q`,
        )
      ).rows[0]
    const conn = await pool.connect()
    try {
      await conn.query('BEGIN')
      await conn.query('SET LOCAL ROLE lvm_user')
      await conn.query("SELECT set_config('request.jwt.claims',$1,true)", [
        JSON.stringify({ sub: fixture.global.id, role: 'lvm_user' }),
      ])
      const read = (
        await conn.query('SELECT public.get_organization($1,$2) AS data', [
          fixture.church,
          fixture.annex,
        ])
      ).rows[0].data
      assert.ok(read.ministries.length >= 2)
      assert.ok(read.history.length >= 7)
      await assert.rejects(
        conn.query('SELECT * FROM private.organization_history'),
        (error) => error.code === '42501',
      )
    } finally {
      await conn.query('ROLLBACK')
      conn.release()
    }
    results.push({
      database,
      fingerprints,
      scopedRpc: true,
      directPrivateReadDenied: true,
    })
  } finally {
    await pool.end()
  }
}
assert.deepEqual(results[0].fingerprints, results[1].fingerprints)
await writeFile(
  '/qa-output/m10-restore-results.json',
  JSON.stringify(
    { passed: true, results, syntheticOnly: true, productionTouched: false },
    null,
    2,
  ),
)
console.log(
  'PASS M10 restore: exact synthetic data/history fingerprints, scoped RPC and restored private grants',
)
