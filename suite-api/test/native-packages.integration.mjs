import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import {
  mkdtemp,
  readFile,
  writeFile,
  readdir,
  rename,
  unlink,
  stat,
  rm,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { canonical, digest } from '../offline-service.mjs'
import { validateServiceRecord } from '../service-record.mjs'
import {
  createNativeServicePackages,
  createPackageFileStorage,
  createDeviceBackend,
  serviceSongDocument,
  createWorshipExchangeRepository,
  prepareOfflineWorshipEditor,
  offlineWorshipEditorReady,
} from './native-package-client.mjs'

// Import-only from the fixture gate. Never accepts an external API or database.
export async function startNativePackageGate({
  a,
  b,
  church,
  annexA,
  annexB,
  serviceA,
  serviceB,
  manifest,
  expected,
}) {
  assert.equal(process.env.LVM_ORIGIN, 'https://lvm-qa.invalid')
  assert.equal(process.env.LVM_TEST_URL, 'http://api-off:4318')
  const origin = 'https://lvm-qa.invalid'
  const root = await mkdtemp(join(tmpdir(), 'lvm-native-package-check-'))
  const journalRoot = await mkdtemp(join(tmpdir(), 'lvm-native-editor-check-'))
  let current = a.id,
    online = true,
    interrupted = true,
    failPackageRemoval = false
  const counts = new Map(),
    credentials = new Map()
  const device = (credentials) =>
    createDeviceBackend({
      apiUrl: `${origin}/api`,
      storage: {
        getItem: async (key) => credentials.get(key) ?? null,
        setItem: async (key, value) => {
          credentials.set(key, value)
        },
        removeItem: async (key) => {
          credentials.delete(key)
        },
      },
      fetcher: async (url, init) => {
        assert.equal(new URL(url).origin, origin)
        if (!online) throw new Error('QA offline')
        const internal = `http://api-on:4318${new URL(url).pathname}${new URL(url).search}`
        const response = await fetch(internal, init)
        assert.equal(response.url, internal)
        assert.equal(response.redirected, false)
        // The fixed QA mapper is not a TLS or Android trust-store test.
        return new Response(await response.arrayBuffer(), {
          status: response.status,
          headers: response.headers,
        })
      },
    })
  const native = device(credentials)
  let activeBackend = native
  const login = await native.client.auth.signInWithPassword({
    email: a.email,
    password: a.password,
  })
  assert.equal(login.error, null, 'Native QA login must succeed')
  const token = (await native.readStoredSession()).access_token
  assert.match(token, /^n_[A-Za-z0-9_-]{43}$/)
  const filePath = (name) => {
    assert.match(name, /^[a-f0-9]{64}\.[0-9]{12}\.json(?:\.part)?$/)
    return join(root, name)
  }
  const files = {
    list: () => readdir(root),
    read: (name) => readFile(filePath(name), 'utf8'),
    remove: async (name) => {
      await unlink(filePath(name)).catch((error) => {
        if (error.code !== 'ENOENT') throw error
      })
    },
    commit: async (name, text) => {
      if (failPackageRemoval && JSON.parse(text).raw === null)
        throw new Error('QA deletion blocked')
      await writeFile(filePath(name + '.part'), text, { flag: 'wx' })
      await rename(filePath(name + '.part'), filePath(name))
    },
    size: async () =>
      (
        await Promise.all(
          (await readdir(root)).map(
            async (name) => (await stat(filePath(name))).size,
          ),
        )
      ).reduce((sum, value) => sum + value, 0),
  }
  const open = () =>
    createNativeServicePackages({
      storage: createPackageFileStorage(files, async (key) =>
        createHash('sha256').update(key).digest('hex'),
      ),
      hash: async (value) => digest(value),
      currentUserId: () => current,
      uuid: randomUUID,
      request: async (path, init) => {
        if (interrupted && path.endsWith(manifest.resources[2].sha256))
          throw new Error('QA interrupted')
        counts.set(path, (counts.get(path) || 0) + 1)
        return activeBackend.fetch(`${origin}${path}`, init)
      },
    })
  let repo = open()
  const signal = () => AbortSignal.timeout(30000)
  const scope = manifest.scope
  let saved
  const cleanup = async () => {
    assert.ok(resolve(root).startsWith(resolve(tmpdir()) + sep))
    assert.ok(root.includes('lvm-native-package-check-'))
    await rm(root, { recursive: true, force: true })
    assert.ok(resolve(journalRoot).startsWith(resolve(tmpdir()) + sep))
    assert.ok(journalRoot.includes('lvm-native-editor-check-'))
    await rm(journalRoot, { recursive: true, force: true })
  }
  try {
    await assert.rejects(repo.prepare(scope, signal()), /QA interrupted/)
    assert.equal(await repo.read(scope), null)
    assert.equal((await repo.localEntries())[0].state, 'incomplete')
    interrupted = false
    saved = await repo.prepare(scope, signal())
    for (const descriptor of manifest.resources.slice(0, 2)) {
      const path = `/api/churches/${church}/annexes/${annexA}/services/${serviceA}/offline/${descriptor.sha256}`
      assert.equal(
        counts.get(path),
        1,
        'Previously committed resources must be reused',
      )
    }
    assert.equal(saved.manifest.sha256, manifest.sha256)
    const localInventory = await repo.localEntries()
    assert.equal(localInventory.length, 1)
    assert.equal(localInventory[0].state, 'saved')
    assert.equal(
      localInventory[0].recordBytes,
      await files.size(),
      'Registered package size must match its committed UTF-8 file',
    )
    assert.deepEqual(Object.keys(localInventory[0]).sort(), [
      'recordBytes',
      'scope',
      'state',
    ])
    const journal = {
      getItem: (key) =>
        readFile(join(journalRoot, digest(key)), 'utf8').catch((error) => {
          if (error.code === 'ENOENT') return null
          throw error
        }),
      setItem: (key, value) => writeFile(join(journalRoot, digest(key)), value),
    }
    const editorScope = { ...scope, branchId: randomUUID() }
    const openEditor = () =>
      createWorshipExchangeRepository({
        scope: editorScope,
        storage: journal,
        uuid: randomUUID,
        isActive: () => current === a.id,
        request: (path, init) => activeBackend.fetch(`${origin}${path}`, init),
      })
    let editor = openEditor()
    const prepared = await prepareOfflineWorshipEditor(
      saved,
      editor,
      randomUUID,
    )
    assert.equal(offlineWorshipEditorReady(prepared), true)
    assert.equal(prepared.pending, null)
    assert.deepEqual(
      prepared.draft.entries.map((entry) => entry.snapshot.sections),
      expected.items
        .filter((item) => item.kind === 'SONG')
        .map((item) => item.song.sections),
    )
    editor.dispose()
    online = false
    editor = openEditor()
    assert.equal(offlineWorshipEditorReady(await editor.read()), true)
    await editor.edit((draft) => ({
      ...draft,
      entries: draft.entries.map((entry, index) =>
        index ? entry : { ...entry, toKey: 'G' },
      ),
    }))
    const queued = await editor.queue()
    await assert.rejects(editor.flush(), /QA offline/)
    editor.dispose()
    editor = openEditor()
    assert.deepEqual((await editor.read()).pending, queued.pending)
    for (const file of await readdir(journalRoot))
      assert.ok(
        !(await readFile(join(journalRoot, file), 'utf8')).includes(token),
      )
    online = true
    assert.equal((await editor.flush()).pending, null)
    const appliedProposal = await native.fetch(
      `${origin}/api/churches/${church}/services/${encodeURIComponent(serviceA)}/worship`,
      { method: 'GET', headers: { 'X-LVM-Account': a.id } },
    )
    assert.equal(appliedProposal.status, 200)
    assert.deepEqual(
      (await appliedProposal.json()).plan,
      queued.pending.input.plan,
    )
    assert.deepEqual(
      (await prepareOfflineWorshipEditor(saved, editor, randomUUID)).draft,
      queued.draft,
    )
    editor.dispose()
    console.log(
      'Native first-open offline editor: authenticated bootstrap, separate file journal, restart, queued UUID, real reconnection and proposal preservation passed',
    )
    online = false
    repo = open()
    const restored = await repo.read(scope)
    assert.equal(canonical(restored), canonical(saved))
    const exported = {
      ...restored.manifest.service,
      items: restored.manifest.resources
        .filter((resource) => resource.kind !== 'READING')
        .map((resource) => restored.resources[resource.sha256]),
    }
    validateServiceRecord({ id: serviceA, venue: '', service: exported })
    assert.deepEqual(exported, expected)
    for (const item of exported.items.filter((item) => item.kind === 'SONG')) {
      const doc = serviceSongDocument(item.song)
      assert.equal(doc.meta.key, item.song.key)
      assert.equal(
        doc.sections[0].lines[0].lyrics,
        item.song.sections[0].lines[0].text,
      )
    }
    assert.ok(
      Object.values(restored.resources).some(
        (resource) => resource.kind === 'SERMON',
      ),
    )
    assert.ok(
      Object.values(restored.resources).some(
        (resource) => resource.kind === 'SCRIPTURE',
      ),
    )
    for (const name of await readdir(root))
      assert.ok(
        !(await files.read(name)).includes(token),
        'Package files must not contain native credentials',
      )
    current = b.id
    await assert.rejects(repo.read(scope), { name: 'AbortError' })
    assert.deepEqual(await repo.list(), [])
    current = a.id
    online = true
    const cross = { ...scope, annexId: annexB, serviceId: serviceB }
    await assert.rejects(
      repo.prepare(cross, signal()),
      (error) => error.status === 403,
    )
    assert.equal((await repo.read(scope)).manifest.sha256, manifest.sha256)
    const otherCredentials = new Map()
    const otherNative = device(otherCredentials)
    assert.equal(
      (
        await otherNative.client.auth.signInWithPassword({
          email: b.email,
          password: b.password,
        })
      ).error,
      null,
    )
    current = b.id
    activeBackend = otherNative
    const otherScope = {
      ...scope,
      userId: b.id,
      annexId: annexB,
      serviceId: serviceB,
    }
    const otherSaved = await repo.prepare(otherScope, signal())
    assert.equal(otherSaved.manifest.scope.userId, b.id)
    current = a.id
    activeBackend = native
    assert.deepEqual(
      (await repo.list()).map((value) => value.manifest.scope.userId),
      [a.id],
    )
    await assert.rejects(repo.remove(otherScope), { name: 'AbortError' })
    const disabled = await fetch(
      `http://api-off:4318/api/churches/${church}/annexes/${annexA}/services/${serviceA}/offline`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-LVM-Client': 'native',
          'X-LVM-Account': a.id,
        },
      },
    )
    assert.equal(
      disabled.status,
      401,
      'Native token must fail when the server flag is absent',
    )
    return {
      async checkRevision(newer) {
        assert.equal((await repo.read(scope)).manifest.sha256, manifest.sha256)
        await repo.checkAccess(scope, signal())
        const refreshed = await repo.prepare(scope, signal())
        assert.equal(refreshed.manifest.sha256, newer.sha256)
        assert.equal(refreshed.manifest.serviceRevision, 2)
      },
      async checkRevocation() {
        failPackageRemoval = true
        await assert.rejects(
          repo.checkAccess(scope, signal()),
          (error) => error.status === 403 && error.cleanupFailed,
        )
        assert.deepEqual(await repo.list(), [])
        await assert.rejects(repo.read(scope), (error) => error.status === 403)
        repo = open()
        await assert.rejects(
          repo.read(scope),
          (error) => error.status === 428 && error.requiresRevalidation,
        )
        assert.deepEqual(await repo.list(), [])
        const quarantined = await repo.localEntries()
        assert.equal(quarantined.length, 1)
        assert.equal(quarantined[0].state, 'revalidation')
        failPackageRemoval = false
        const raw = await native.fetch(
          `${origin}/api/churches/${church}/annexes/${annexA}/services/${serviceA}/offline/${manifest.resources[0].sha256}`,
          { method: 'GET', headers: { 'X-LVM-Account': a.id } },
        )
        assert.equal(raw.status, 403)
        await native.client.auth.signOut()
        assert.equal(credentials.size, 0)
        current = null
        await repo.clearAccount(a.id)
        assert.deepEqual(await repo.list(), [])
        current = b.id
        activeBackend = otherNative
        const remaining = await repo.list()
        assert.equal(remaining.length, 1)
        assert.equal(remaining[0].manifest.sha256, otherSaved.manifest.sha256)
        await repo.remove(otherScope)
        assert.deepEqual(await repo.localEntries(), [])
        const stillOnServer = await otherNative.fetch(
          `${origin}/api/churches/${church}/annexes/${annexB}/services/${serviceB}/offline`,
          { method: 'GET', headers: { 'X-LVM-Account': b.id } },
        )
        assert.equal(
          stillOnServer.status,
          200,
          'Removing a download must not remove its institutional service',
        )
        await otherNative.client.auth.signOut()
        assert.equal(otherCredentials.size, 0)
        current = null
      },
      cleanup,
    }
  } catch (error) {
    await cleanup()
    throw error
  }
}
