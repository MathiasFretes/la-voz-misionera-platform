import assert from 'node:assert/strict'
import console from 'node:console'
import process from 'node:process'
import { setTimeout } from 'node:timers'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID, createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { createServer as httpsServer } from 'node:https'
import { request as httpRequest } from 'node:http'
import { createServer as netServer } from 'node:net'
import { dirname, resolve, join, extname } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { verifyWorshipWorkspace } from './verify-worship-workspace-real.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const worshipMode = process.argv.includes('--worship')
const uiRoot = worshipMode ? resolve(root, '../LVM Worship/apps/web') : root
const uiRepository = worshipMode ? resolve(root, '../LVM Worship') : root
assert.equal(
  execFileSync('git', ['status', '--porcelain'], {
    cwd: uiRepository,
    encoding: 'utf8',
  }).trim(),
  '',
  'Commit the UI candidate before real browser QA',
)
const uiCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: uiRepository,
  encoding: 'utf8',
}).trim()
const id = randomUUID(),
  remote = `/tmp/lvm-arrangement-browser-qa-${id}`
const output = join(
  root,
  worshipMode
    ? 'test-results/worship-workspace-real'
    : 'test-results/arrangements-real',
  id,
)
const origin = 'https://lvm-qa.invalid:5195'
const browserProfile = join(output, 'browser-profile')
let browserRestarts = 0,
  browserProfileRemoved = false
const openssl =
  process.platform === 'win32'
    ? 'C:/Program Files/Git/usr/bin/openssl.exe'
    : 'openssl'
await mkdir(output, { recursive: true })
const ssh = (script) =>
  execFileSync(
    'ssh',
    [
      '-o',
      'BatchMode=yes',
      '-o',
      'ConnectTimeout=10',
      'hostinger-vps',
      'sh',
      '-s',
    ],
    {
      input: `set -eu\n${script}\n`,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    },
  )
const inQa = (command) =>
  ssh(
    `cd '${remote}/source'\nsh suite-api/test/arrangements-browser-qa.sh ${command}`,
  )
const archive = join(output, 'source.tar')
assert.match(remote, /^\/tmp\/lvm-arrangement-browser-qa-[a-f0-9-]{36}$/)
assert.equal(
  execFileSync('git', ['status', '--porcelain', '--', 'suite-api'], {
    cwd: root,
    encoding: 'utf8',
  }).trim(),
  '',
  'Commit API sources before QA',
)
execFileSync(
  'git',
  ['archive', '--format=tar', '-o', archive, 'HEAD', 'suite-api'],
  {
    cwd: root,
  },
)
const archiveSha256 = createHash('sha256')
  .update(await readFile(archive))
  .digest('hex')
const uiIndexSha256 = createHash('sha256')
  .update(await readFile(join(uiRoot, 'dist/index.html')))
  .digest('hex')
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
const key = join(output, 'tls.key'),
  cert = join(output, 'tls.crt')
execFileSync(
  openssl,
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    key,
    '-out',
    cert,
    '-days',
    '1',
    '-subj',
    '/CN=lvm-qa.invalid',
    '-addext',
    'subjectAltName=DNS:lvm-qa.invalid',
  ],
  { stdio: 'ignore' },
)
const free = netServer()
const publicKey = execFileSync(openssl, [
  'x509',
  '-in',
  cert,
  '-pubkey',
  '-noout',
])
const publicDer = execFileSync(openssl, ['pkey', '-pubin', '-outform', 'DER'], {
  input: publicKey,
})
const qaCertificateSpki = createHash('sha256')
  .update(publicDer)
  .digest('base64')
await new Promise((resolveReady) => free.listen(0, '127.0.0.1', resolveReady))
const localPort = free.address().port
await new Promise((resolveClosed) => free.close(resolveClosed))
let created = false,
  tunnel,
  server,
  browser,
  passed = false,
  cleaned = false
const checks = [],
  errors = [],
  metadata = []
try {
  ssh(
    `test ! -e '${remote}'\nmkdir -m 700 '${remote}'\nmkdir '${remote}/source'`,
  )
  created = true
  execFileSync('scp', ['-q', archive, `hostinger-vps:${remote}/source.tar`])
  ssh(
    `test "$(sha256sum '${remote}/source.tar' | cut -d ' ' -f 1)" = '${archiveSha256}'\ntar -xf '${remote}/source.tar' -C '${remote}/source'`,
  )
  const startup = inQa('start')
  await writeFile(join(output, 'startup.log'), startup)
  const remotePort = startup.match(/^QA_API_PORT=(\d+)$/m)?.[1]
  assert.ok(remotePort, 'QA API must report its unique loopback port')
  tunnel = spawn(
    'ssh',
    [
      '-N',
      '-o',
      'BatchMode=yes',
      '-o',
      'ExitOnForwardFailure=yes',
      '-L',
      `127.0.0.1:${localPort}:127.0.0.1:${remotePort}`,
      'hostinger-vps',
    ],
    { stdio: 'ignore' },
  )
  for (let attempt = 0; ; attempt++) {
    if (tunnel.exitCode !== null) throw new Error('QA tunnel exited')
    try {
      const health = await globalThis.fetch(
        `http://127.0.0.1:${localPort}/api/health`,
      )
      if (health.ok) break
    } catch {
      /* bounded startup observation */
    }
    assert.ok(attempt < 30, 'QA API tunnel did not become healthy')
    await new Promise((resolveWait) => setTimeout(resolveWait, 250))
  }
  server = httpsServer(
    { key: await readFile(key), cert: await readFile(cert) },
    async (incoming, outgoing) => {
      if (incoming.headers.host !== 'lvm-qa.invalid:5195') {
        outgoing.writeHead(421).end()
        return
      }
      if (incoming.url.startsWith('/api/')) {
        const upstream = httpRequest(
          {
            hostname: '127.0.0.1',
            port: localPort,
            path: incoming.url,
            method: incoming.method,
            headers: { ...incoming.headers },
          },
          (response) => {
            metadata.push({
              method: incoming.method,
              path: incoming.url.split('?')[0],
              status: response.statusCode,
            })
            outgoing.writeHead(response.statusCode, response.headers)
            response.pipe(outgoing)
          },
        )
        upstream.on('error', () => {
          outgoing.writeHead(502).end()
        })
        incoming.pipe(upstream)
        return
      }
      try {
        const pathname = decodeURIComponent(
          new URL(incoming.url, origin).pathname,
        )
        const dist = resolve(uiRoot, 'dist'),
          requested = resolve(dist, '.' + pathname)
        assert.ok(
          requested === dist ||
            requested.startsWith(
              dist + (process.platform === 'win32' ? '\\' : '/'),
            ),
        )
        let file = requested,
          content
        try {
          content = await readFile(file)
        } catch {
          file = join(dist, 'index.html')
          content = await readFile(file)
        }
        const types = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.json': 'application/json',
          '.svg': 'image/svg+xml',
          '.woff': 'font/woff',
          '.woff2': 'font/woff2',
          '.png': 'image/png',
        }
        outgoing
          .writeHead(200, {
            'Content-Type': types[extname(file)] || 'application/octet-stream',
            'Cache-Control': 'no-store',
          })
          .end(content)
      } catch {
        outgoing.writeHead(404).end()
      }
    },
  )
  await new Promise((resolveReady, reject) => {
    server.once('error', reject)
    server.listen(5195, '127.0.0.1', resolveReady)
  })
  const launchOptions = {
    headless: true,
    args: [
      '--host-resolver-rules=MAP lvm-qa.invalid 127.0.0.1',
      '--no-proxy-server',
      `--ignore-certificate-errors-spki-list=${qaCertificateSpki}`,
    ],
  }
  // Trust exception applies only to this self-signed, one-day QA origin.
  const contextOptions = {
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 1000 },
  }
  async function launchPersistent(offline) {
    const next = await chromium.launchPersistentContext(browserProfile, {
      ...launchOptions,
      ...contextOptions,
    })
    browser = next.browser()
    assert.ok(browser?.isConnected())
    await next.setOffline(offline)
    return next
  }
  let context
  if (worshipMode) context = await launchPersistent(false)
  else {
    browser = await chromium.launch(launchOptions)
    context = await browser.newContext(contextOptions)
  }
  let page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  async function restartBrowserOffline() {
    assert.ok(worshipMode)
    const url = page.url()
    assert.ok(url.startsWith(origin + '/'))
    const previous = browser
    const session = (await context.cookies(origin)).find(
      (cookie) => cookie.name === '__Host-lvm_session',
    )
    assert.ok(session?.httpOnly && session.secure)
    await context.close()
    assert.equal(previous.isConnected(), false, 'Previous Chromium must exit')
    context = await launchPersistent(true)
    assert.notEqual(browser, previous)
    const restored = (await context.cookies(origin)).find(
      (cookie) => cookie.name === '__Host-lvm_session',
    )
    assert.ok(restored?.httpOnly && restored.secure)
    assert.equal(
      restored.value,
      session.value,
      'Session survives without injection',
    )
    page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    browserRestarts++
    return { page, context }
  }
  const initialSessionRequest = worshipMode
    ? page.waitForRequest(
        (request) => new URL(request.url()).pathname.endsWith('/auth/session'),
        { timeout: 10000 },
      )
    : null
  await page.goto(origin)
  if (initialSessionRequest) {
    const request = await initialSessionRequest
    assert.equal(
      request.url(),
      `${origin}/api/auth/session`,
      'The built app must use the QA API base, including /api',
    )
    const response = await request.response()
    assert.equal(response?.status(), 200)
    assert.ok(Object.hasOwn(await response.json(), 'session'))
    checks.push(
      'The actual Worship build requests the JSON session endpoint at the isolated same-origin /api/auth/session',
    )
  }
  // Keep DNS, Secure cookie processing and every authenticated request inside
  // Chromium; Node's APIRequestContext does not use Chromium's QA host mapping.
  async function browserRequest(method, url, options = {}) {
    assert.ok(url.startsWith(origin + '/api/'))
    const result = await page.evaluate(
      async ({ method, url, data, headers }) => {
        const response = await globalThis.fetch(url, {
          method,
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', ...headers },
          ...(data === undefined ? {} : { body: JSON.stringify(data) }),
        })
        return { status: response.status, body: await response.json() }
      },
      { method, url, data: options.data, headers: options.headers || {} },
    )
    return {
      status: () => result.status,
      ok: () => result.status >= 200 && result.status < 300,
      json: async () => result.body,
      text: async () => JSON.stringify(result.body),
    }
  }
  const api = {
    post: (url, options) => browserRequest('POST', url, options),
    put: (url, options) => browserRequest('PUT', url, options),
    get: (url, options) => browserRequest('GET', url, options),
  }
  const signup = await api.post(`${origin}/api/auth/signup`, {
    headers: { Origin: origin },
    data: { email: `arrangement-${id}@example.com`, password: randomUUID() },
  })
  assert.equal(signup.status(), 201)
  const account = (await signup.json()).user.id
  assert.match(account, /^[a-f0-9-]{36}$/)
  inQa(`promote '${account}'`)
  const cookies = await context.cookies(origin)
  assert.ok(
    cookies.some(
      (cookie) =>
        cookie.name === '__Host-lvm_session' &&
        cookie.httpOnly &&
        cookie.secure,
    ),
    'Real server cookie must be Secure and HttpOnly',
  )
  async function rpc(name, data) {
    const response = await api.post(`${origin}/api/data/rpc/${name}`, {
      headers: { Origin: origin, 'X-LVM-Account': account },
      data,
    })
    assert.ok(
      response.ok(),
      `${name}: HTTP ${response.status()} ${await response.text()}`,
    )
    return response.json()
  }
  const church = randomUUID(),
    annex = randomUUID()
  await rpc('save_church', {
    p_id: church,
    p_name: 'Iglesia QA aislada',
    p_status: 'active',
    p_expected_revision: 0,
  })
  await rpc('save_annex', {
    p_church_id: church,
    p_id: annex,
    p_name: 'Central QA real',
    p_status: 'active',
    p_expected_revision: 0,
  })
  const published = (
    await rpc('mutate_editor_song', {
      p_operation_id: randomUUID(),
      p_action: 'save_published',
      p_song_id: null,
      p_personal_song_id: null,
      p_payload: {
        title: 'Original LVM QA real',
        artist: 'José Pérez',
        default_key: 'G',
        tags: ['QA'],
        chordpro_content: '[G/B]Cantamos en comunidad',
      },
    })
  ).row
  if (worshipMode) {
    await verifyWorshipWorkspace({
      page,
      context,
      origin,
      api,
      rpc,
      account,
      church,
      annex,
      published,
      output,
      checks,
      errors,
      restartBrowserOffline,
    })
    passed = true
  } else {
    await page.goto(`${origin}/arrangements?churchId=${church}`)
    await page.getByLabel('Anexo', { exact: true }).selectOption(annex)
    await page
      .getByRole('textbox', { name: 'Buscar canción por título', exact: true })
      .fill('Original LVM QA real')
    await page
      .getByRole('button', {
        name: 'Crear arreglo de Original LVM QA real',
        exact: true,
      })
      .click()
    await page
      .getByRole('textbox', { name: 'Nombre del arreglo', exact: true })
      .fill('Acústico real')
    await page
      .getByRole('textbox', { name: 'Letra y acordes', exact: true })
      .fill('# Estrofa\n[G/B]Cantamos en comunidad')
    await page
      .getByRole('button', { name: 'Guardar nueva versión', exact: true })
      .click()
    await expect(
      page.getByText('Nueva versión guardada.', { exact: false }),
    ).toBeVisible()
    let catalog = await rpc('list_song_arrangements', {
      p_church_id: church,
      p_annex_id: annex,
    })
    assert.equal(catalog.length, 1)
    assert.equal(catalog[0].revision, 1)
    assert.equal(catalog[0].document.song.songId, published.id)
    checks.push('Browser created revision 1 through real HTTPS API/PostgreSQL')
    const arrangement = catalog[0],
      serviceId = 'qa-' + randomUUID()
    const record = {
      id: serviceId,
      venue: 'QA',
      worshipAfterItemId: 'manual',
      service: {
        schemaVersion: '0.1',
        id: serviceId,
        title: 'Culto original QA',
        startsAt: '2026-12-02T12:00:00Z',
        setlist: { id: 'qa-set', name: 'QA' },
        items: [
          {
            id: 'manual',
            kind: 'ANNOUNCEMENT',
            announcement: { title: 'Manual', body: 'Conservar' },
          },
        ],
      },
    }
    const savedService = await api.put(
      `${origin}/api/churches/${church}/services/${serviceId}`,
      {
        headers: {
          Origin: origin,
          'X-LVM-Account': account,
          'X-LVM-Operation': randomUUID(),
        },
        data: record,
      },
    )
    assert.ok(savedService.ok())
    await rpc('save_service_offline_settings', {
      p_church_id: church,
      p_service_id: serviceId,
      p_annex_id: annex,
      p_rights: 'original',
      p_credit: 'Contenido original de QA',
      p_readings: [],
      p_expected_revision: 0,
    })
    await rpc('save_worship_arrangements', {
      p_church_id: church,
      p_service_id: serviceId,
      p_selections: [
        { arrangementId: arrangement.id, revision: 1, key: 'G' },
        { arrangementId: arrangement.id, revision: 1, key: 'A' },
      ],
      p_expected_revision: 0,
      p_service_revision: 1,
      p_operation_id: randomUUID(),
    })
    const apply = await api.post(
      `${origin}/api/churches/${church}/services/${serviceId}/worship/apply`,
      {
        headers: {
          Origin: origin,
          'X-LVM-Account': account,
          'X-LVM-Operation': randomUUID(),
        },
        data: { revision: 1, serviceRevision: 1 },
      },
    )
    assert.ok(apply.ok())
    const approved = await apply.json()
    await page
      .getByRole('button', { name: 'Editar Acústico real', exact: true })
      .click()
    await page
      .getByRole('textbox', { name: 'Nombre del arreglo', exact: true })
      .fill('Mi borrador anterior al conflicto')
    await page
      .getByRole('button', { name: 'Cerrar editor', exact: true })
      .click()
    await page.reload()
    await page.getByLabel('Anexo', { exact: true }).selectOption(annex)
    await page
      .getByRole('button', { name: 'Editar Acústico real', exact: true })
      .click()
    await expect(
      page.getByRole('textbox', { name: 'Nombre del arreglo', exact: true }),
    ).toHaveValue('Mi borrador anterior al conflicto')
    await rpc('save_song_arrangement', {
      p_church_id: church,
      p_annex_id: annex,
      p_arrangement_id: arrangement.id,
      p_source_song_id: published.id,
      p_document: { ...arrangement.document, name: 'Revisión concurrente' },
      p_expected_revision: 1,
      p_operation_id: randomUUID(),
    })
    await page
      .getByRole('button', { name: 'Guardar nueva versión', exact: true })
      .click()
    await expect(page.getByRole('alert')).toContainText('El arreglo cambió')
    await expect(
      page.getByRole('textbox', { name: 'Nombre del arreglo', exact: true }),
    ).toHaveValue('Mi borrador anterior al conflicto')
    await page.screenshot({
      path: join(output, 'real-conflict-desktop.png'),
      fullPage: true,
    })
    checks.push(
      'Browser draft survives reload and a real stale revision returns 409 without overwriting it',
    )
    await page
      .getByRole('button', { name: 'Consultar historial', exact: true })
      .click()
    await page
      .getByText('Versión 1 · Acústico real · Nueva', { exact: true })
      .click()
    await page
      .getByRole('button', {
        name: 'Preparar revisión desde versión 1',
        exact: true,
      })
      .click()
    await page
      .getByRole('textbox', { name: 'Nombre del arreglo', exact: true })
      .fill('Revisión resuelta en navegador')
    await page
      .getByLabel('Preparación', { exact: true })
      .selectOption('rehearsed')
    await page
      .getByRole('button', { name: 'Guardar nueva versión', exact: true })
      .click()
    await expect(
      page.getByText('Nueva versión guardada.', { exact: false }),
    ).toBeVisible()
    const versions = await rpc('get_song_arrangement_versions', {
      p_church_id: church,
      p_annex_id: annex,
      p_arrangement_id: arrangement.id,
    })
    assert.deepEqual(
      versions.map((version) => version.revision),
      [3, 2, 1],
    )
    assert.equal(versions[0].document.preparation, 'rehearsed')
    assert.deepEqual(versions[2].document, arrangement.document)
    const plans = await api.get(`${origin}/api/churches/${church}/services`, {
      headers: { 'X-LVM-Account': account },
    })
    assert.ok(plans.ok())
    assert.deepEqual(
      (await plans.json()).find((row) => row.id === serviceId),
      approved,
    )
    assert.equal(approved.service.items[1].song.key, 'G')
    assert.equal(approved.service.items[2].song.key, 'A')
    assert.equal(
      approved.service.items[2].song.sections[0].lines[0].chords[0].symbol,
      'A/C#',
    )
    checks.push(
      'Explicit historical choice saved revision 3; revisions 1/2 and approved service/manual item remain unchanged',
    )
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({
      path: join(output, 'real-catalog-mobile.png'),
      fullPage: true,
    })
    assert.ok(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
      ),
    )
    assert.deepEqual(errors, [])
    assert.ok(
      metadata.some(
        (entry) =>
          entry.path.endsWith('/save_song_arrangement') && entry.status === 409,
      ),
    )
    passed = true
  }
} catch (error) {
  if (browser) {
    const page = browser.contexts()[0]?.pages()[0]
    if (page) {
      await page
        .screenshot({
          path: join(output, 'failure-screen.png'),
          fullPage: true,
        })
        .catch(() => {})
      await writeFile(
        join(output, 'worker-state.json'),
        JSON.stringify(
          await page
            .evaluate(async () => ({
              secureContext: globalThis.isSecureContext,
              controlled: !!globalThis.navigator.serviceWorker?.controller,
              registrations: (
                (await globalThis.navigator.serviceWorker?.getRegistrations()) ||
                []
              ).map((row) => ({
                scope: row.scope,
                active: row.active?.state,
                installing: row.installing?.state,
              })),
            }))
            .catch(() => null),
          null,
          2,
        ),
      )
    }
  }
  await writeFile(
    join(output, 'failure.txt'),
    `${error.stack || error.message}\nBrowser errors: ${JSON.stringify(errors)}`,
  )
  throw error
} finally {
  if (browser) await browser.close()
  if (worshipMode) {
    assert.equal(resolve(browserProfile), resolve(output, 'browser-profile'))
    await rm(browserProfile, { recursive: true, force: true })
    browserProfileRemoved = true
  }
  if (server) await new Promise((resolveClosed) => server.close(resolveClosed))
  if (tunnel) tunnel.kill()
  if (created) {
    const cleanup = inQa('cleanup')
    await writeFile(join(output, 'cleanup.log'), cleanup)
    cleaned = cleanup.includes(
      'PASS disposable browser cluster and secrets removed',
    )
    if (cleaned)
      ssh(`test ! -d '${remote}/source/.qa-secrets'\nrm -rf -- '${remote}'`)
  }
  // No passwords/cookies/tokens or TLS private keys enter the evidence report.
  const { unlink } = await import('node:fs/promises')
  await unlink(key)
  await writeFile(
    join(output, 'results.json'),
    JSON.stringify(
      {
        passed,
        checks,
        sourceCommit,
        uiCommit,
        uiMode: worshipMode ? 'worship' : 'service',
        archiveSha256,
        uiIndexSha256,
        realBrowser: true,
        realPostgres: true,
        selfSignedQaTls: true,
        qaCertificateSpki,
        productionAccess: false,
        nativeAuthEnabled: false,
        qaClusterRemoved: cleaned,
        browserRestarts,
        browserProfileRemoved,
        metadata,
        errors,
      },
      null,
      2,
    ),
  )
}
assert.ok(cleaned, 'QA teardown must be confirmed')
console.log(
  `PASS real browser/API/PostgreSQL arrangement gate. Evidence: ${output}`,
)
