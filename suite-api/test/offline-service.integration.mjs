import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import pg from 'pg'
import { digest, canonical } from '../offline-service.mjs'
import { validateServiceRecord } from '../service-record.mjs'
assert.equal(process.env.LVM_ORIGIN, 'https://lvm-qa.invalid')
const base = process.env.LVM_TEST_URL
assert.equal(
  base,
  'http://api-off:4318',
  'Only the disposable QA API is accepted',
)
const pool = new pg.Pool({
  host: 'postgres',
  database: 'lvm_worship',
  user: 'lvm_owner',
  password: (await readFile('/run/secrets/postgres_password', 'utf8')).trim(),
})
const checks = [],
  users = [],
  church = randomUUID(),
  annexA = randomUUID(),
  annexB = randomUUID()
let nativeGate
async function request(
  path,
  actor,
  { method = 'GET', data, account = actor?.id } = {},
) {
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      Origin: process.env.LVM_ORIGIN,
      'Content-Type': 'application/json',
      ...(actor ? { Cookie: actor.cookie, 'X-LVM-Account': account } : {}),
      'X-LVM-Operation': randomUUID(),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
  const body = await response.json()
  return {
    status: response.status,
    body,
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  }
}
const ok = (result) => {
  assert.equal(result.status, 200, JSON.stringify(result))
  return result.body
}
const forbidden = (result) =>
  assert.equal(result.status, 403, JSON.stringify(result))
async function signup(label) {
  const email = `offline-${label}-${randomUUID()}@example.com`,
    password = randomUUID()
  const r = await request('auth/signup', null, {
    method: 'POST',
    data: {
      email,
      password,
    },
  })
  assert.equal(r.status, 201)
  const actor = { id: r.body.user.id, cookie: r.cookie, email, password }
  users.push(actor.id)
  return actor
}
const rpc = (name, actor, data) =>
  request(`data/rpc/${name}`, actor, { method: 'POST', data })
const record = (id) => ({
  id,
  venue: 'QA room',
  service: {
    schemaVersion: '0.1',
    id,
    title: 'Culto QA original',
    startsAt: '2026-11-29T19:00:00-03:00',
    setlist: { id: 'set-qa', name: 'QA' },
    items: [
      {
        id: 'song',
        kind: 'SONG',
        song: {
          id: 'original',
          title: 'Canción QA',
          key: 'G',
          sections: [
            {
              kind: 'verse',
              label: 'Estrofa',
              lines: [
                {
                  text: 'Cantamos juntos',
                  chords: [{ symbol: 'G', index: 0 }],
                },
              ],
            },
          ],
        },
      },
      {
        id: 'outline',
        kind: 'SERMON',
        sermon: {
          title: 'Bosquejo QA',
          body: 'Introducción y aplicación de autoría QA.',
        },
      },
      {
        id: 'reading',
        kind: 'SCRIPTURE',
        scripture: {
          reference: 'Lectura QA 1',
          version: 'Texto original de prueba',
          text: 'Texto institucional original de QA.',
          source: 'LVM QA',
        },
      },
      {
        id: 'notice',
        kind: 'ANNOUNCEMENT',
        announcement: { title: 'Aviso QA', body: 'Ensayo de prueba' },
      },
    ],
  },
})
try {
  const admin = await signup('admin'),
    a = await signup('a'),
    b = await signup('b')
  await pool.query("UPDATE public.users SET role='admin' WHERE id=$1", [
    admin.id,
  ])
  ok(
    await rpc('save_church', admin, {
      p_id: church,
      p_name: 'Offline QA',
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  for (const actor of [a, b])
    ok(
      await rpc('save_church_membership', admin, {
        p_church_id: church,
        p_user_id: actor.id,
        p_role: 'leader',
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  for (const [id, name, actor] of [
    [annexA, 'Anexo QA A', a],
    [annexB, 'Anexo QA B', b],
  ]) {
    ok(
      await rpc('save_annex', admin, {
        p_church_id: church,
        p_id: id,
        p_name: name,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
    ok(
      await rpc('save_annex_membership', admin, {
        p_church_id: church,
        p_annex_id: id,
        p_user_id: actor.id,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  }
  const serviceA = 'service-a',
    serviceB = 'service-b'
  for (const [id, annex] of [
    [serviceA, annexA],
    [serviceB, annexB],
  ]) {
    ok(
      await request(`churches/${church}/services/${id}`, admin, {
        method: 'PUT',
        data: record(id),
      }),
    )
    ok(
      await rpc('save_service_offline_settings', admin, {
        p_church_id: church,
        p_service_id: id,
        p_annex_id: annex,
        p_rights: 'original',
        p_credit: 'Material institucional original de QA',
        p_readings: [
          {
            reference: 'Capítulo QA completo',
            version: 'Original',
            text: 'Contenido complementario autorizado de QA.',
            source: 'LVM QA',
          },
        ],
        p_expected_revision: 0,
      }),
    )
  }
  checks.push('Explicit annex assignment and authorized institutional content')
  const rollback = await readFile(
    new URL('../schema/013_offline_service_annexes.down.sql', import.meta.url),
    'utf8',
  )
  const rollbackConnection = await pool.connect()
  try {
    await assert.rejects(
      rollbackConnection.query(rollback),
      (error) => error.code === '55000',
    )
    await rollbackConnection.query('ROLLBACK')
  } finally {
    rollbackConnection.release()
  }
  checks.push('Rollback refuses to erase annex assignments already in use')

  const path = (annex, id) =>
    `churches/${church}/annexes/${annex}/services/${id}/offline`
  const manifest = ok(await request(path(annexA, serviceA), a))
  assert.equal(manifest.scope.userId, a.id)
  assert.equal(manifest.scope.annexId, annexA)
  assert.equal(manifest.resources.length, 5)
  const { sha256, ...payload } = manifest
  assert.equal(digest(payload), sha256)
  for (const resource of manifest.resources) {
    const data = ok(
      await request(`${path(annexA, serviceA)}/${resource.sha256}`, a),
    )
    assert.equal(digest(data), resource.sha256)
    assert.equal(Buffer.byteLength(canonical(data)), resource.bytes)
  }
  checks.push(
    'Real API/PostgreSQL manifest and all songs/outlines/readings/announcements with SHA-256 and byte counts',
  )
  if (existsSync(new URL('./offline-client.mjs', import.meta.url))) {
    const { createServicePackages, serviceFromPackage } =
      await import('./offline-client.mjs')
    const rows = new Map()
    const cache = createServicePackages(
      {
        read: async (key) => rows.get(key) ?? null,
        update: async (key, change) => {
          const next = change(rows.get(key) ?? null)
          if (next === null) rows.delete(key)
          else rows.set(key, next)
        },
      },
      async (value) => digest(value),
    )
    const counts = new Map()
    let interrupted = true
    const dependencies = () => ({
      generation: randomUUID(),
      signal: AbortSignal.timeout(30000),
      isCurrent: () => true,
      prepareShell: async () => {},
      manifest: async () => ok(await request(path(annexA, serviceA), a)),
      resource: async (hash) => {
        if (interrupted && hash === manifest.resources[2].sha256)
          throw new Error('QA interrupted')
        counts.set(hash, (counts.get(hash) || 0) + 1)
        return ok(await request(`${path(annexA, serviceA)}/${hash}`, a))
      },
    })
    await assert.rejects(
      cache.prepare(manifest.scope, dependencies()),
      /QA interrupted/,
    )
    assert.equal(await cache.read(manifest.scope), null)
    interrupted = false
    const downloaded = await cache.prepare(manifest.scope, dependencies())
    assert.equal(counts.get(manifest.resources[0].sha256), 1)
    assert.equal(counts.get(manifest.resources[1].sha256), 1)
    assert.equal(
      (await cache.read(manifest.scope)).manifest.sha256,
      manifest.sha256,
    )
    const exported = serviceFromPackage(downloaded)
    validateServiceRecord({ id: serviceA, venue: '', service: exported })
    assert.deepEqual(exported, record(serviceA).service)
    checks.push(
      'Worship client core against real API/PostgreSQL: interruption, resume, verified resources and valid Presenter Service 0.1 export',
    )
  }
  if (existsSync(new URL('./native-package-client.mjs', import.meta.url))) {
    const { startNativePackageGate } =
      await import('./native-packages.integration.mjs')
    nativeGate = await startNativePackageGate({
      a,
      b,
      church,
      annexA,
      annexB,
      serviceA,
      serviceB,
      manifest,
      expected: record(serviceA).service,
    })
    checks.push(
      'Native package client against real API/PostgreSQL: authenticated download, interruption, file restart, scope isolation and Service export',
    )
  }
  assert.equal((await request(path(annexA, serviceA), null)).status, 401)
  forbidden(await request(path(annexA, serviceA), a, { account: b.id }))
  forbidden(await request(path(annexA, serviceA), b))
  forbidden(await request(path(annexB, serviceA), a))
  forbidden(
    await request(
      `${path(annexA, serviceA)}/${manifest.resources[0].sha256}`,
      b,
    ),
  )
  assert.equal(
    ok(await request(path(annexB, serviceB), admin)).scope.userId,
    admin.id,
  )
  checks.push(
    'Anonymous, wrong-account, cross-annex and replayed resource URLs denied; global admin institutional access retained',
  )
  assert.deepEqual(
    ok(await request(`churches/${church}/services`, a)).map((s) => s.id),
    [serviceA],
  )
  forbidden(await request(`churches/${church}/services/${serviceA}/worship`, b))
  forbidden(
    await request(`churches/${church}/services/${serviceA}`, b, {
      method: 'PUT',
      data: { ...record(serviceA), revision: 1 },
    }),
  )
  forbidden(
    await request(`churches/${church}/services/${serviceA}`, b, {
      method: 'DELETE',
      data: { revision: 1 },
    }),
  )
  forbidden(
    await rpc('save_service_offline_settings', a, {
      p_church_id: church,
      p_service_id: serviceA,
      p_annex_id: annexB,
      p_rights: 'original',
      p_credit: 'not authorized',
      p_readings: [],
      p_expected_revision: 1,
    }),
  )
  checks.push(
    'Legacy church listing/planning/worship paths cannot bypass annex authorization',
  )
  assert.equal(
    (
      await rpc('save_service_offline_settings', admin, {
        p_church_id: church,
        p_service_id: serviceA,
        p_annex_id: annexA,
        p_rights: 'original',
        p_credit: 'QA',
        p_readings: [],
        p_expected_revision: 0,
      })
    ).status,
    409,
  )
  const changed = record(serviceA)
  changed.service.items[0].song.sections[0].lines[0].text =
    'Nueva revisión de QA'
  ok(
    await request(`churches/${church}/services/${serviceA}`, a, {
      method: 'PUT',
      data: { ...changed, revision: 1 },
    }),
  )
  const newer = ok(await request(path(annexA, serviceA), a))
  assert.equal(newer.serviceRevision, 2)
  assert.notEqual(newer.sha256, manifest.sha256)
  assert.equal(
    (
      await request(
        `${path(annexA, serviceA)}/${manifest.resources[0].sha256}`,
        a,
      )
    ).status,
    409,
  )
  checks.push(
    'Revision/CAS conflicts and stale resource hashes reject an outdated package',
  )
  if (nativeGate) {
    await nativeGate.checkRevision(newer)
    checks.push(
      'Native cache retains a verified old snapshot until explicit refresh, then commits the new real service revision',
    )
  }
  ok(
    await rpc('save_annex_membership', admin, {
      p_church_id: church,
      p_annex_id: annexA,
      p_user_id: a.id,
      p_status: 'suspended',
      p_expected_revision: 1,
    }),
  )
  forbidden(await request(path(annexA, serviceA), a))
  forbidden(
    await request(`${path(annexA, serviceA)}/${newer.resources[0].sha256}`, a),
  )
  forbidden(await request(`churches/${church}/services/${serviceA}/worship`, a))
  checks.push(
    'Membership revocation immediately rejects fresh manifests, resources and existing exchange paths',
  )
  if (nativeGate) {
    await nativeGate.checkRevocation()
    checks.push(
      'Native client quarantines a revoked package across restart despite failed deletion, then clears it and its credential without touching another account',
    )
  }
  const connection = await pool.connect()
  try {
    await connection.query('BEGIN')
    await connection.query('SET LOCAL ROLE lvm_user')
    await connection.query("SELECT set_config('request.jwt.claims',$1,true)", [
      JSON.stringify({ sub: b.id }),
    ])
    await assert.rejects(
      connection.query('SELECT * FROM private.service_annexes'),
      (e) => e.code === '42501',
    )
    await connection.query('ROLLBACK')
    await connection.query('BEGIN')
    await connection.query('SET LOCAL ROLE lvm_user')
    await assert.rejects(
      connection.query('SELECT private.get_worship_exchange($1,$2)', [
        church,
        serviceA,
      ]),
      (e) => e.code === '42501',
    )
    await connection.query('ROLLBACK')
  } finally {
    connection.release()
  }
  checks.push(
    'SQL denies direct table access and invocation of unscoped legacy helpers',
  )
  console.log(
    JSON.stringify(
      {
        passed: checks.length,
        checks,
        productionAccess: false,
        nativeAuthEnabled: false,
        nativeClientQaAuthEnabled: !!nativeGate,
      },
      null,
      2,
    ),
  )
} finally {
  await nativeGate?.cleanup()
  await pool.query('DELETE FROM private.churches WHERE id=$1', [church])
  await pool.query('DELETE FROM public.users WHERE id=ANY($1::uuid[])', [users])
  await pool.end()
}
