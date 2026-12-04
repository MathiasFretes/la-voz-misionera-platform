import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import pg from 'pg'

assert.equal(process.env.LVM_ORIGIN, 'https://lvm-qa.invalid')
assert.equal(
  process.env.LVM_TEST_URL,
  'http://api-off:4318',
  'Only disposable M10 QA is accepted',
)
const pool = new pg.Pool({
  host: 'postgres',
  database: 'lvm_worship',
  user: 'lvm_owner',
  password: (await readFile('/run/secrets/postgres_password', 'utf8')).trim(),
})
const church = randomUUID(),
  otherChurch = randomUUID(),
  annex = randomUUID(),
  otherAnnex = randomUUID(),
  foreignAnnex = randomUUID()
const ids = {
  ministry: randomUUID(),
  team: randomUUID(),
  assignment: randomUUID(),
}
const checks = []
async function request(path, actor, data, account = actor?.id) {
  const r = await fetch(`${process.env.LVM_TEST_URL}/api/${path}`, {
    method: 'POST',
    headers: {
      Origin: process.env.LVM_ORIGIN,
      'Content-Type': 'application/json',
      ...(actor ? { Cookie: actor.cookie } : {}),
      ...(account ? { 'X-LVM-Account': account } : {}),
    },
    body: JSON.stringify(data),
  })
  const responseText = await r.text()
  return {
    status: r.status,
    body: responseText ? JSON.parse(responseText) : null,
    cookie: r.headers.get('set-cookie')?.split(';')[0],
  }
}
const rpc = (name, actor, data = {}) => request(`data/rpc/${name}`, actor, data)
const ok = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r.body))
  return r.body
}
const deny = (r) => assert.equal(r.status, 403, JSON.stringify(r.body))
const scope = { p_church_id: church, p_annex_id: annex }
const get = (actor) => rpc('get_organization', actor, scope)
const operation = (action, id, payload, revision = 0, teamRevision = null) => ({
  ...scope,
  p_action: action,
  p_entity_id: id,
  p_payload: payload,
  p_expected_revision: revision,
  p_team_revision: teamRevision,
  p_operation_id: randomUUID(),
})
async function signup(name) {
  const r = await request('auth/signup', null, {
    email: `m10-${randomUUID()}@example.com`,
    password: randomUUID(),
    options: { data: { full_name: name } },
  })
  assert.equal(r.status, 201)
  return { id: r.body.user.id, cookie: r.cookie }
}
try {
  const global = await signup('Global QA'),
    admin = await signup('Administración QA'),
    member = await signup('Ana QA'),
    second = await signup('Mateo QA'),
    outsider = await signup('Externo QA'),
    revoked = await signup('Revocado QA')
  await pool.query("UPDATE public.users SET role='admin' WHERE id=$1", [
    global.id,
  ])
  for (const [id, name] of [
    [church, 'Iglesia A QA'],
    [otherChurch, 'Iglesia B QA'],
  ])
    ok(
      await rpc('save_church', global, {
        p_id: id,
        p_name: name,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  for (const [c, a, name] of [
    [church, annex, 'Anexo A1 QA'],
    [church, otherAnnex, 'Anexo A2 QA'],
    [otherChurch, foreignAnnex, 'Anexo B1 QA'],
  ])
    ok(
      await rpc('save_annex', global, {
        p_church_id: c,
        p_id: a,
        p_name: name,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  for (const actor of [global, admin, member, second, revoked]) {
    ok(
      await rpc('save_church_membership', global, {
        p_church_id: church,
        p_user_id: actor.id,
        p_role: [global, admin, revoked].includes(actor) ? 'admin' : 'member',
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
    ok(
      await rpc('save_annex_membership', global, {
        ...scope,
        p_user_id: actor.id,
        p_status: 'active',
        p_expected_revision: 0,
      }),
    )
  }
  ok(
    await rpc('save_church_membership', global, {
      p_church_id: otherChurch,
      p_user_id: outsider.id,
      p_role: 'member',
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  ok(
    await rpc('save_annex_membership', global, {
      p_church_id: otherChurch,
      p_annex_id: foreignAnnex,
      p_user_id: outsider.id,
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  const scopes = ok(await rpc('list_organization_scopes', admin))
  assert.deepEqual(
    scopes.map((s) => s.annexId),
    [annex],
  )
  assert.deepEqual(ok(await rpc('list_organization_scopes', member)), [])
  deny(
    await rpc('get_organization', admin, { ...scope, p_annex_id: otherAnnex }),
  )
  deny(
    await rpc('get_organization', admin, {
      p_church_id: otherChurch,
      p_annex_id: foreignAnnex,
    }),
  )
  deny(
    await rpc('get_organization', global, {
      ...scope,
      p_annex_id: foreignAnnex,
    }),
  )
  deny(await get(member))
  deny(await get(outsider))
  assert.equal((await rpc('get_organization', null, scope)).status, 401)
  checks.push('church_annex_and_directory_isolation')

  const create = operation('ministry.save', ids.ministry, {
    name: 'Música QA',
    status: 'active',
  })
  const first = ok(await rpc('mutate_organization', admin, create))
  assert.equal(first.row.revision, 1)
  const h1 = (
    await pool.query('SELECT count(*)::int n FROM private.organization_history')
  ).rows[0].n
  assert.deepEqual(ok(await rpc('mutate_organization', admin, create)), first)
  assert.equal(
    (
      await pool.query(
        'SELECT count(*)::int n FROM private.organization_history',
      )
    ).rows[0].n,
    h1,
  )
  assert.equal((await rpc('mutate_organization', global, create)).status, 409)
  assert.equal(
    (
      await request(
        'data/rpc/mutate_organization',
        global,
        { ...create, p_operation_id: randomUUID() },
        admin.id,
      )
    ).status,
    403,
  )
  assert.equal(
    (
      await rpc('mutate_organization', admin, {
        ...create,
        p_payload: { name: 'Cambio', status: 'active' },
      })
    ).status,
    409,
  )
  checks.push('idempotent_uuid_actor_and_account_binding')
  deny(
    await rpc('mutate_organization', global, {
      ...create,
      p_annex_id: otherAnnex,
      p_operation_id: randomUUID(),
    }),
  )
  deny(
    await rpc('mutate_organization', admin, {
      ...create,
      p_annex_id: otherAnnex,
      p_entity_id: randomUUID(),
      p_operation_id: randomUUID(),
    }),
  )
  deny(
    await rpc('mutate_organization', global, {
      ...operation('team.save', randomUUID(), {
        name: 'Foreign',
        status: 'active',
        ministry_id: ids.ministry,
      }),
      p_annex_id: otherAnnex,
    }),
  )
  const team = ok(
    await rpc(
      'mutate_organization',
      admin,
      operation('team.save', ids.team, {
        name: 'Equipo QA',
        status: 'active',
        ministry_id: ids.ministry,
      }),
    ),
  ).row
  const assign = operation(
    'member.save',
    ids.assignment,
    {
      team_id: ids.team,
      user_id: member.id,
      role: 'responsible',
      status: 'active',
    },
    0,
    team.revision,
  )
  ok(await rpc('mutate_organization', admin, assign))
  let data = ok(await get(admin))
  assert.equal(data.members[0].user_id, member.id)
  assert.equal(data.members[0].role, 'responsible')
  deny(await get(member))
  assert.equal(data.teams[0].revision, 2)
  for (const rpcName of ['save_annex_membership', 'save_church_membership']) {
    const target =
      rpcName === 'save_annex_membership'
        ? { ...scope, p_user_id: second.id }
        : { p_church_id: church, p_user_id: second.id, p_role: 'member' }
    ok(
      await rpc(rpcName, global, {
        ...target,
        p_status: 'suspended',
        p_expected_revision: 1,
      }),
    )
    deny(
      await rpc(
        'mutate_organization',
        admin,
        operation(
          'member.save',
          randomUUID(),
          {
            team_id: ids.team,
            user_id: second.id,
            role: 'member',
            status: 'active',
          },
          0,
          2,
        ),
      ),
    )
    ok(
      await rpc(rpcName, global, {
        ...target,
        p_status: 'active',
        p_expected_revision: 2,
      }),
    )
  }
  deny(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'member.save',
        randomUUID(),
        {
          team_id: ids.team,
          user_id: outsider.id,
          role: 'member',
          status: 'active',
        },
        0,
        2,
      ),
    ),
  )
  assert.equal(
    (
      await rpc(
        'mutate_organization',
        admin,
        operation(
          'member.save',
          randomUUID(),
          {
            team_id: ids.team,
            user_id: second.id,
            role: 'responsible',
            status: 'active',
          },
          0,
          2,
        ),
      )
    ).status,
    409,
  )
  assert.equal(
    (
      await rpc(
        'mutate_organization',
        admin,
        operation(
          'member.save',
          randomUUID(),
          {
            team_id: ids.team,
            user_id: second.id,
            role: 'admin',
            status: 'active',
          },
          0,
          2,
        ),
      )
    ).status,
    400,
  )
  assert.equal(
    (await pool.query('SELECT role FROM public.users WHERE id=$1', [member.id]))
      .rows[0].role,
    'user',
  )
  assert.equal(
    (
      await pool.query(
        'SELECT role FROM private.church_memberships WHERE church_id=$1 AND user_id=$2',
        [church, member.id],
      )
    ).rows[0].role,
    'member',
  )
  assert.ok(!JSON.stringify(data).includes('@example.com'))
  assert.ok(!JSON.stringify(data).includes('cookie'))
  checks.push('members_responsible_no_elevation_or_private_contacts')
  const competing = await Promise.all(
    ['Música Uno', 'Música Dos'].map((name) =>
      rpc(
        'mutate_organization',
        admin,
        operation('ministry.save', ids.ministry, { name, status: 'active' }, 1),
      ),
    ),
  )
  assert.deepEqual(competing.map((r) => r.status).sort(), [200, 409])
  const current = ok(await get(admin)).ministries[0]
  assert.equal(current.revision, 2)
  checks.push('real_revision_conflict')

  await pool.query(
    "CREATE FUNCTION private.m10_qa_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'QA audit failure' USING ERRCODE='XX000'; END $$; CREATE TRIGGER m10_qa_audit_failure BEFORE INSERT ON private.organization_history FOR EACH ROW EXECUTE FUNCTION private.m10_qa_audit_failure()",
  )
  const failed = operation('ministry.save', randomUUID(), {
    name: 'Audit failure QA',
    status: 'active',
  })
  try {
    assert.equal((await rpc('mutate_organization', admin, failed)).status, 500)
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int n FROM private.organization_ministries WHERE id=$1',
          [failed.p_entity_id],
        )
      ).rows[0].n,
      0,
    )
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int n FROM private.organization_operations WHERE operation_id=$1',
          [failed.p_operation_id],
        )
      ).rows[0].n,
      0,
    )
  } finally {
    await pool.query(
      'DROP TRIGGER m10_qa_audit_failure ON private.organization_history; DROP FUNCTION private.m10_qa_audit_failure()',
    )
  }
  checks.push('transactional_audit_failure_rolls_back')
  await assert.rejects(
    pool.query('DELETE FROM private.organization_history WHERE entity_id=$1', [
      ids.ministry,
    ]),
    (error) => error.code === '55000',
  )
  const connection = await pool.connect()
  try {
    await assert.rejects(
      connection.query(
        await readFile('/app/test/../schema/015_organization.down.sql', 'utf8'),
      ),
      (error) => error.code === '55000',
    )
  } finally {
    await connection.query('ROLLBACK')
    connection.release()
  }
  assert.equal(ok(await get(admin)).ministries.length, 1)
  checks.push('immutable_history_and_data_protected_rollback')
  ok(
    await rpc('save_church_membership', global, {
      p_church_id: church,
      p_user_id: admin.id,
      p_role: 'admin',
      p_status: 'suspended',
      p_expected_revision: 1,
    }),
  )
  deny(await get(admin))
  deny(await rpc('mutate_organization', admin, create))
  ok(
    await rpc('save_church_membership', global, {
      p_church_id: church,
      p_user_id: admin.id,
      p_role: 'admin',
      p_status: 'active',
      p_expected_revision: 2,
    }),
  )
  ok(
    await rpc('save_annex_membership', global, {
      ...scope,
      p_user_id: admin.id,
      p_status: 'suspended',
      p_expected_revision: 1,
    }),
  )
  deny(await get(admin))
  deny(await rpc('mutate_organization', admin, create))
  ok(
    await rpc('save_annex_membership', global, {
      ...scope,
      p_user_id: admin.id,
      p_status: 'active',
      p_expected_revision: 2,
    }),
  )
  ok(await get(revoked))
  await pool.query('DELETE FROM private.auth_sessions WHERE user_id=$1', [
    revoked.id,
  ])
  assert.equal((await get(revoked)).status, 401)
  checks.push('suspension_and_session_revocation')
  assert.equal(
    (
      await rpc(
        'mutate_organization',
        admin,
        operation(
          'team.save',
          ids.team,
          { name: 'Equipo QA', status: 'archived', ministry_id: ids.ministry },
          2,
        ),
      )
    ).status,
    409,
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'member.save',
        ids.assignment,
        {
          team_id: ids.team,
          user_id: member.id,
          role: 'responsible',
          status: 'archived',
        },
        1,
        2,
      ),
    ),
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'team.save',
        ids.team,
        { name: 'Equipo QA', status: 'archived', ministry_id: ids.ministry },
        3,
      ),
    ),
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'ministry.save',
        ids.ministry,
        { name: current.name, status: 'archived' },
        2,
      ),
    ),
  )
  data = ok(await get(admin))
  assert.equal(data.ministries[0].status, 'archived')
  assert.equal(data.teams[0].status, 'archived')
  assert.equal(data.members[0].status, 'archived')
  assert.ok(data.history.length >= 7)
  checks.push('explicit_archive_preserves_assignments_and_audit')
  const departing = await signup('Baja QA')
  ok(
    await rpc('save_church_membership', global, {
      p_church_id: church,
      p_user_id: departing.id,
      p_role: 'member',
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  ok(
    await rpc('save_annex_membership', global, {
      ...scope,
      p_user_id: departing.id,
      p_status: 'active',
      p_expected_revision: 0,
    }),
  )
  const lifecycleMinistry = randomUUID(),
    lifecycleTeam = randomUUID(),
    lifecycleMember = randomUUID()
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation('ministry.save', lifecycleMinistry, {
        name: 'Bajas QA',
        status: 'active',
      }),
    ),
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation('team.save', lifecycleTeam, {
        name: 'Equipo bajas QA',
        status: 'active',
        ministry_id: lifecycleMinistry,
      }),
    ),
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'member.save',
        lifecycleMember,
        {
          team_id: lifecycleTeam,
          user_id: departing.id,
          role: 'responsible',
          status: 'active',
        },
        0,
        1,
      ),
    ),
  )
  const deleted = await rpc('admin_delete_user', global, {
    target_user_id: departing.id,
  })
  assert.ok([200, 204].includes(deleted.status), JSON.stringify(deleted.body))
  const retired = ok(await get(admin)).members.find(
    (row) => row.id === lifecycleMember,
  )
  assert.equal(retired.user_id, null)
  assert.equal(retired.status, 'archived')
  assert.equal(retired.display_name, 'Cuenta eliminada')
  assert.ok(
    ok(await get(admin)).history.some(
      (row) => row.entity_kind === 'account.removed',
    ),
  )
  ok(
    await rpc(
      'mutate_organization',
      admin,
      operation(
        'team.save',
        lifecycleTeam,
        {
          name: 'Equipo bajas QA',
          status: 'archived',
          ministry_id: lifecycleMinistry,
        },
        3,
      ),
    ),
  )
  checks.push(
    'existing_account_deletion_archives_assignments_without_losing_history',
  )
  await writeFile(
    '/qa-output/m10-browser.json',
    JSON.stringify({
      qa: true,
      api: 'http://api-off:4318',
      origin: process.env.LVM_ORIGIN,
      global,
      admin,
      church,
      annex,
      otherChurch,
      otherAnnex,
      foreignAnnex,
      member,
      second,
    }),
    { mode: 0o644 },
  )
  await writeFile(
    '/qa-output/m10-api-results.json',
    JSON.stringify(
      { checks, passed: true, productionTouched: false, physicalGate: false },
      null,
      2,
    ),
  )
  console.log(`PASS M10 API/PostgreSQL: ${checks.join(', ')}`)
} finally {
  await pool.end()
}
