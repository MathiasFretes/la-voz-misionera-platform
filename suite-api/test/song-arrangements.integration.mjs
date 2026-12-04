import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import pg from 'pg'
import { parseWorshipPlan } from '../worship-contract.mjs'

assert.equal(process.env.LVM_ORIGIN, 'https://lvm-qa.invalid')
assert.equal(
  process.env.LVM_TEST_URL,
  'http://api-off:4318',
  'Only disposable QA is allowed',
)
const base = process.env.LVM_TEST_URL
const pool = new pg.Pool({
  host: 'postgres',
  database: 'lvm_worship',
  user: 'lvm_owner',
  password: (await readFile('/run/secrets/postgres_password', 'utf8')).trim(),
})
const c = randomUUID(),
  a = randomUUID(),
  b = randomUUID(),
  arrangement = randomUUID(),
  service = `arrangement-${randomUUID()}`
async function request(
  path,
  actor,
  data,
  method = 'POST',
  account = actor?.id,
) {
  const response = await fetch(`${base}/api/${path}`, {
    method,
    headers: {
      Origin: process.env.LVM_ORIGIN,
      'Content-Type': 'application/json',
      ...(actor ? { Cookie: actor.cookie } : {}),
      ...(account ? { 'X-LVM-Account': account } : {}),
      'X-LVM-Operation': randomUUID(),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  })
  return {
    status: response.status,
    body: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  }
}
const rpc = (name, actor, data) => request(`data/rpc/${name}`, actor, data)
const ok = (result) => {
  assert.equal(result.status, 200, JSON.stringify(result))
  return result.body
}
async function signup() {
  const result = await request('auth/signup', null, {
    email: `arrangement-${randomUUID()}@example.com`,
    password: randomUUID(),
  })
  assert.equal(result.status, 201)
  return { id: result.body.user.id, cookie: result.cookie }
}
try {
  const admin = await signup(),
    musician = await signup(),
    outsider = await signup()
  await pool.query("UPDATE public.users SET role='admin' WHERE id=$1", [
    admin.id,
  ])
  ok(
    await rpc('save_church', admin, {
      p_id: c,
      p_name: 'Arrangement QA',
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  for (const actor of [musician, outsider])
    ok(
      await rpc('save_church_membership', admin, {
        p_church_id: c,
        p_user_id: actor.id,
        p_role: 'member',
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  for (const [id, actor] of [
    [a, musician],
    [b, outsider],
  ]) {
    ok(
      await rpc('save_annex', admin, {
        p_church_id: c,
        p_id: id,
        p_name: 'QA',
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
    ok(
      await rpc('save_annex_membership', admin, {
        p_church_id: c,
        p_annex_id: id,
        p_user_id: actor.id,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  }
  const published = ok(
    await rpc('mutate_editor_song', admin, {
      p_operation_id: randomUUID(),
      p_action: 'save_published',
      p_song_id: null,
      p_personal_song_id: null,
      p_payload: {
        title: 'Original arrangement QA',
        default_key: 'G',
        tags: ['QA'],
        chordpro_content: '[G/B]Cantamos en comunidad',
      },
    }),
  ).row
  assert.ok(published.id)
  const doc = {
    name: 'Acústico',
    genre: 'Adoración',
    preparation: 'new',
    links: [],
    song: {
      songId: published.id,
      title: published.title,
      key: 'G',
      arrangement: [1],
      sections: [
        {
          kind: 'verse',
          label: 'Estrofa',
          lines: [
            {
              text: 'Cantamos en comunidad',
              chords: [{ symbol: 'G/B', index: 0 }],
            },
          ],
        },
      ],
    },
  }
  const create = {
    p_church_id: c,
    p_annex_id: a,
    p_arrangement_id: arrangement,
    p_source_song_id: published.id,
    p_document: doc,
    p_expected_revision: 0,
    p_operation_id: randomUUID(),
  }
  const first = ok(await rpc('save_song_arrangement', admin, create))
  assert.deepEqual(ok(await rpc('save_song_arrangement', admin, create)), first)
  assert.equal(
    (
      await rpc('save_song_arrangement', musician, {
        ...create,
        p_expected_revision: 1,
        p_operation_id: randomUUID(),
      })
    ).status,
    403,
  )
  assert.equal(
    (
      await rpc('list_song_arrangements', outsider, {
        p_church_id: c,
        p_annex_id: a,
      })
    ).status,
    403,
  )
  assert.equal(
    ok(
      await rpc('list_song_arrangements', musician, {
        p_church_id: c,
        p_annex_id: a,
      }),
    ).length,
    1,
  )
  const record = {
    id: service,
    venue: 'QA',
    worshipAfterItemId: 'welcome',
    service: {
      schemaVersion: '0.1',
      id: service,
      title: 'Culto QA',
      startsAt: '2026-12-02T12:00:00Z',
      setlist: { id: 'set-qa', name: 'QA' },
      items: [
        {
          id: 'welcome',
          kind: 'ANNOUNCEMENT',
          announcement: { title: 'Bienvenida', body: 'Manual' },
        },
      ],
    },
  }
  ok(await request(`churches/${c}/services/${service}`, admin, record, 'PUT'))
  ok(
    await rpc('save_service_offline_settings', admin, {
      p_church_id: c,
      p_service_id: service,
      p_annex_id: a,
      p_rights: 'original',
      p_credit: 'Contenido original QA',
      p_readings: [],
      p_expected_revision: 0,
    }),
  )
  const submit = {
    p_church_id: c,
    p_service_id: service,
    p_selections: [
      { arrangementId: arrangement, revision: 1, key: 'G' },
      { arrangementId: arrangement, revision: 1, key: 'A' },
    ],
    p_expected_revision: 0,
    p_service_revision: 1,
    p_operation_id: randomUUID(),
  }
  // Both actors may access annex A: denial must come from account binding,
  // rather than relying on insufficient permissions of the replacement session.
  for (const [name, data] of [
    ['list_song_arrangements', { p_church_id: c, p_annex_id: a }],
    ['save_worship_arrangements', submit],
  ]) {
    assert.equal(
      (await request(`data/rpc/${name}`, admin, data, 'POST', musician.id))
        .status,
      403,
    )
  }
  assert.equal(
    (
      await pool.query(
        'SELECT count(*)::int AS n FROM private.worship_plans WHERE church_id=$1 AND service_id=$2',
        [c, service],
      )
    ).rows[0].n,
    0,
    'A stale account command must not create a proposal under another account',
  )
  assert.equal(
    (
      await request(
        'data/rpc/list_song_arrangements',
        null,
        { p_church_id: c, p_annex_id: a },
        'POST',
        musician.id,
      )
    ).status,
    401,
  )
  assert.equal(
    (
      await request(
        'data/rpc/list_song_arrangements',
        musician,
        { p_church_id: c, p_annex_id: a },
        'POST',
        null,
      )
    ).status,
    200,
    'Legacy web clients without an account header remain supported',
  )
  const proposal = ok(await rpc('save_worship_arrangements', musician, submit))
  parseWorshipPlan(proposal.plan)
  assert.equal(
    proposal.plan.songs[1].sections[0].lines[0].chords[0].symbol,
    'A/C#',
  )
  assert.deepEqual(
    ok(await rpc('save_worship_arrangements', musician, submit)),
    proposal,
  )
  const approved = ok(
    await request(`churches/${c}/services/${service}/worship/apply`, admin, {
      revision: 1,
      serviceRevision: 1,
    }),
  )
  assert.equal(approved.service.items.length, 3)
  assert.deepEqual(approved.service.items[0], record.service.items[0])
  const competing = await Promise.all(
    ['Uno', 'Dos'].map((name) =>
      rpc('save_song_arrangement', admin, {
        ...create,
        p_expected_revision: 1,
        p_document: { ...doc, name },
        p_operation_id: randomUUID(),
      }),
    ),
  )
  assert.deepEqual(competing.map((result) => result.status).sort(), [200, 409])
  const history = ok(
    await rpc('get_song_arrangement_versions', musician, {
      p_church_id: c,
      p_annex_id: a,
      p_arrangement_id: arrangement,
    }),
  )
  assert.equal(history.length, 2)
  assert.deepEqual(
    history.find((version) => version.revision === 1).document,
    doc,
  )
  const serviceAfter = ok(
    await request(`churches/${c}/services`, admin, undefined, 'GET'),
  ).find((record) => record.id === service)
  assert.deepEqual(serviceAfter, approved)
  assert.equal(
    ok(
      await rpc('get_worship_arrangement_occurrences', musician, {
        p_church_id: c,
        p_service_id: service,
        p_plan_revision: 1,
      }),
    ).length,
    2,
  )
  const clientModule = new URL('./arrangement-client.mjs', import.meta.url)
  if (process.env.LVM_REQUIRE_WORSHIP_CLIENT === '1')
    assert.ok(
      existsSync(clientModule),
      'Pinned Worship client bundle is required',
    )
  if (existsSync(clientModule)) {
    const client = await import(clientModule.href)
    let active = true
    const scope = { userId: musician.id, churchId: c, annexId: a }
    const catalogClient = client.createArrangementCatalog({
      scope,
      serviceId: service,
      isActive: () => active,
      request: (path, init) =>
        fetch(`${base}${path}`, {
          ...init,
          headers: {
            ...Object.fromEntries(new globalThis.Headers(init.headers)),
            Origin: process.env.LVM_ORIGIN,
            Cookie: musician.cookie,
          },
        }),
    })
    const versionOne = client.selectArrangementVersion(
      (await catalogClient.versions(arrangement)).find(
        (row) => row.revision === 1,
      ),
      scope,
    )
    const literalDocument = globalThis.structuredClone(doc)
    literalDocument.song.sections[0].lines[0].text =
      '😀 [texto literal] Cantamos en comunidad'
    const third = ok(
      await rpc('save_song_arrangement', admin, {
        ...create,
        p_document: literalDocument,
        p_expected_revision: 2,
        p_operation_id: randomUUID(),
      }),
    )
    const versionThree = client.selectArrangementVersion(third, scope)
    assert.equal(versionOne.revision, 1)
    assert.equal(
      versionOne.snapshot.sections[0].lines[0].text,
      'Cantamos en comunidad',
    )
    const input = {
      scope,
      serviceId: service,
      operationId: randomUUID(),
      revision: 1,
      serviceRevision: 2,
      selections: [
        { version: versionOne, key: 'G' },
        { version: versionThree, key: 'A' },
      ],
    }
    const command = client.arrangementSelectionCommand(input)
    assert.deepEqual(
      client.arrangementSelectionCommand(JSON.parse(JSON.stringify(input))),
      command,
    )
    const prepared = ok(
      await request(
        command.path.replace('/api/', ''),
        musician,
        JSON.parse(command.init.body),
      ),
    )
    assert.deepEqual(prepared.plan.songs, command.expectedSongs)
    assert.equal(
      prepared.plan.songs[1].sections[0].lines[0].text,
      '😀 [texto literal] Cantamos en comunidad',
    )
    assert.deepEqual(
      ok(
        await request(
          command.path.replace('/api/', ''),
          musician,
          JSON.parse(command.init.body),
        ),
      ),
      prepared,
    )
    const provenance = ok(
      await rpc('get_worship_arrangement_occurrences', musician, {
        p_church_id: c,
        p_service_id: service,
        p_plan_revision: 2,
      }),
    )
    assert.deepEqual(
      provenance.map((row) => row.revision),
      [1, 3],
    )
    assert.deepEqual(
      ok(await request(`churches/${c}/services`, admin, undefined, 'GET')).find(
        (record) => record.id === service,
      ),
      approved,
    )
    const plain = {
      ...globalThis.structuredClone(versionOne.snapshot),
      songId: 'legacy-without-arrangement',
      title: 'Canción común de QA',
    }
    const mixed = client.arrangementSelectionCommand({
      ...input,
      operationId: randomUUID(),
      revision: prepared.revision,
      selections: [
        { song: plain, key: 'G' },
        { version: versionThree, key: 'A' },
        { song: plain, key: 'A' },
        { version: versionOne, key: 'G' },
      ],
    })
    const mixedBody = JSON.parse(mixed.init.body)
    const invalid = globalThis.structuredClone(mixedBody)
    invalid.p_selections[2].song.sections[0].lines[0].chords[0].index = 99999
    assert.equal(
      (await rpc('save_worship_arrangements', musician, invalid)).status,
      400,
    )
    const ambiguous = globalThis.structuredClone(mixedBody)
    ambiguous.p_selections[0].arrangementId = arrangement
    assert.equal(
      (await rpc('save_worship_arrangements', musician, ambiguous)).status,
      400,
    )
    assert.equal(
      (await rpc('save_worship_arrangements', outsider, mixedBody)).status,
      403,
    )
    const mixedSaved = ok(
      await rpc('save_worship_arrangements', musician, mixedBody),
    )
    assert.equal(mixedSaved.revision, prepared.revision + 1)
    assert.deepEqual(mixedSaved.plan.songs, mixed.expectedSongs)
    assert.deepEqual(
      ok(await rpc('save_worship_arrangements', musician, mixedBody)),
      mixedSaved,
    )
    assert.equal(
      (
        await rpc('save_worship_arrangements', musician, {
          ...mixedBody,
          p_selections: mixedBody.p_selections.slice().reverse(),
        })
      ).status,
      409,
    )
    const mixedProvenance = ok(
      await rpc('get_worship_arrangement_occurrences', musician, {
        p_church_id: c,
        p_service_id: service,
        p_plan_revision: mixedSaved.revision,
      }),
    )
    assert.deepEqual(
      mixedProvenance.map((row) => [row.ordinal, row.revision]),
      [
        [2, 3],
        [4, 1],
      ],
    )
    assert.deepEqual(
      ok(await request(`churches/${c}/services`, admin, undefined, 'GET')).find(
        (record) => record.id === service,
      ),
      approved,
    )
    console.log(
      'PASS mixed Worship occurrences: exact order, sparse verified provenance, unchanged plain snapshots, atomic validation, replay, UUID reuse rejection and permissions',
    )
    const journalValues = new Map()
    let offline = false
    const journalOptions = {
      scope: {
        userId: musician.id,
        churchId: c,
        annexId: a,
        serviceId: service,
        branchId: randomUUID(),
      },
      storage: {
        getItem: async (key) => journalValues.get(key) ?? null,
        setItem: async (key, value) => {
          journalValues.set(key, value)
        },
      },
      uuid: randomUUID,
      isActive: () => active,
      request: async (path, init) => {
        if (offline) throw new Error('Offline QA')
        if (path === '/api/data/rpc/save_worship_arrangements') {
          const pending = JSON.parse([...journalValues.values()][0]).pending
          assert.equal(JSON.parse(init.body).p_operation_id, pending.id)
        }
        return fetch(`${base}${path}`, {
          ...init,
          headers: {
            ...Object.fromEntries(new globalThis.Headers(init.headers)),
            Origin: process.env.LVM_ORIGIN,
            Cookie: musician.cookie,
          },
        })
      },
    }
    const journal = client.createWorshipExchangeRepository(journalOptions)
    const journalInitial = await journal.refresh()
    assert.equal(journalInitial.exchange.annexId, a)
    const wrongAnnex = client.createWorshipExchangeRepository({
      ...journalOptions,
      scope: { ...journalOptions.scope, annexId: b, branchId: randomUUID() },
    })
    await assert.rejects(wrongAnnex.refresh(), (error) => error.status === 409)
    wrongAnnex.dispose()
    assert.equal(
      journalValues.size,
      1,
      'Wrong-annex exchange must not be persisted',
    )
    await journal.edit((draft) => ({
      ...draft,
      context: { ...draft.context, name: 'Previous musician name' },
      entries: [
        {
          ...client.arrangementVersionEntry(third, scope, randomUUID()),
          toKey: 'A',
        },
        {
          id: randomUUID(),
          song: {
            id: 'legacy-journal',
            title: 'Canción común',
            originalKey: 'G',
            chordpro_content: '[G]Cantamos [D/F#]juntos',
          },
          toKey: 'A',
        },
      ],
    }))
    const journalQueued = await journal.queue()
    offline = true
    await assert.rejects(journal.flush(), /Offline QA/)
    journal.dispose()
    offline = false
    const reopened = client.createWorshipExchangeRepository(journalOptions)
    assert.deepEqual((await reopened.read()).pending, journalQueued.pending)
    const journalSaved = await reopened.flush()
    assert.equal(journalSaved.pending, null)
    assert.deepEqual(
      journalSaved.exchange.plan,
      journalQueued.pending.input.plan,
    )
    assert.deepEqual(
      {
        ...client.buildConnectedWorshipPlan(journalSaved.draft),
        name: journalSaved.exchange.context.name,
      },
      journalQueued.pending.input.plan,
    )
    assert.equal(journalSaved.draft.context.name, 'Previous musician name')

    await reopened.edit((draft) => ({
      ...draft,
      entries: draft.entries.map((entry, i) =>
        i === 0 ? { ...entry, toKey: 'G' } : entry,
      ),
    }))
    const conflictQueued = await reopened.queue()
    const competingCommand = client.arrangementSelectionCommand({
      scope,
      serviceId: service,
      operationId: randomUUID(),
      revision: conflictQueued.pending.input.revision,
      serviceRevision: conflictQueued.pending.input.serviceRevision,
      selections: conflictQueued.pending.selections,
    })
    ok(
      await rpc(
        'save_worship_arrangements',
        musician,
        JSON.parse(competingCommand.init.body),
      ),
    )
    await assert.rejects(reopened.flush(), (error) => error.status === 409)
    const conflict = await reopened.read()
    assert.equal(conflict.conflict.status, 409)
    assert.deepEqual(conflict.pending, conflictQueued.pending)
    assert.deepEqual(conflict.draft, conflictQueued.draft)
    await reopened.cancelPending()
    await reopened.refresh()
    const resolved = await reopened.queue()
    assert.notEqual(resolved.pending.id, conflict.pending.id)
    const resolvedSaved = await reopened.flush()
    assert.equal(resolvedSaved.pending, null)

    for (const [text, expected] of [
      ['x'.repeat(5000), 200],
      ['x'.repeat(5001), 400],
      ['😀'.repeat(5000), 200],
      ['x'.repeat(5000) + ' ', 200],
      ['x'.repeat(5000) + '\t', 400],
    ]) {
      const boundary = globalThis.structuredClone(doc)
      boundary.song.sections[0].lines[0] = { text, chords: [] }
      let clientAccepted = true
      try {
        client.parseArrangementSong(boundary.song)
      } catch {
        clientAccepted = false
      }
      assert.equal(clientAccepted, expected === 200)
      assert.equal(
        (
          await rpc('save_song_arrangement', admin, {
            ...create,
            p_arrangement_id: randomUUID(),
            p_expected_revision: 0,
            p_operation_id: randomUUID(),
            p_document: boundary,
          })
        ).status,
        expected,
      )
    }
    console.log(
      'PASS pinned client/API boundaries: Service-owned name, local draft preservation, real409 with explicit resolution, Unicode/PostgreSQL line limits',
    )
    const journalProvenance = ok(
      await rpc('get_worship_arrangement_occurrences', musician, {
        p_church_id: c,
        p_service_id: service,
        p_plan_revision: resolvedSaved.exchange.revision,
      }),
    )
    assert.deepEqual(
      journalProvenance.map((row) => [row.ordinal, row.revision]),
      [[1, 3]],
    )
    const finalApplied = ok(
      await request(`churches/${c}/services/${service}/worship/apply`, admin, {
        revision: resolvedSaved.exchange.revision,
        serviceRevision: resolvedSaved.exchange.serviceRevision,
      }),
    )
    assert.equal(finalApplied.service.items.length, 3)
    assert.deepEqual(finalApplied.service.items[0], record.service.items[0])
    reopened.dispose()
    console.log(
      'PASS Worship version journal against real API/PostgreSQL: bound annex context, wrong-annex rejection, durable mixed selections, offline restart, exact UUID, structured export and verified sparse provenance',
    )
    active = false
    await assert.rejects(catalogClient.list(), /scope/)
    console.log(
      'PASS Worship arrangement client core against real API/PostgreSQL: exact versions, literal lyrics, canonical bass transposition, recoverable UUID, provenance and unchanged approved service',
    )
  } else
    console.log(
      'SKIP joint Worship arrangement client: no bundled candidate supplied',
    )
  ok(
    await rpc('save_annex_membership', admin, {
      p_church_id: c,
      p_annex_id: a,
      p_user_id: musician.id,
      p_status: 'suspended',
      p_expected_revision: 1,
    }),
  )
  assert.equal(
    (
      await rpc('get_song_arrangement_versions', musician, {
        p_church_id: c,
        p_annex_id: a,
        p_arrangement_id: arrangement,
      })
    ).status,
    403,
  )
  assert.equal(
    (await rpc('save_worship_arrangements', musician, submit)).status,
    403,
  )
  console.log(
    'PASS arrangement HTTP/API/PostgreSQL: publication, scoped catalog, immutable history, two-key occurrences, contract 0.1, apply, real concurrent 409, replay and revocation',
  )
} finally {
  // This test only accepts the ephemeral Docker environment; its entire cluster
  // is discarded by run-isolated.sh. Never delete immutable history piecemeal.
  await pool.end()
}
