import { URL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { execFile } from 'node:child_process'
import assert from 'node:assert/strict'
import process from 'node:process'
import console from 'node:console'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { chromium, expect } from '@playwright/test'
const fixture = JSON.parse(
  await readFile(process.env.LVM_M10_BROWSER_FIXTURE, 'utf8'),
)
assert.equal(fixture.qa, true)
assert.equal(fixture.api, 'http://api-off:4318')
assert.equal(fixture.origin, 'https://lvm-qa.invalid')
const apiContainer = process.env.LVM_M10_API_CONTAINER
assert.match(apiContainer || '', /^[a-f0-9]{64}$/)
// Keep Docker's internal network intact: send synthetic requests over stdin,
// never publish the API or place cookies in command-line arguments.
const transport = `let raw='';for await(const chunk of process.stdin)raw+=chunk;
const input=JSON.parse(raw);const response=await fetch('http://127.0.0.1:4318'+input.path,input.init);
console.log(JSON.stringify({status:response.status,body:await response.text()}));`
async function qaFetch(path, init) {
  assert.ok(path.startsWith('/api/'))
  const result = await new Promise((resolve, reject) => {
    const child = execFile(
      'docker',
      [
        'exec',
        '-i',
        apiContainer,
        'node',
        '--input-type=module',
        '-e',
        transport,
      ],
      { maxBuffer: 2 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    )
    child.stdin.end(JSON.stringify({ path, init }))
  })
  const response = JSON.parse(result)
  return new globalThis.Response(response.body || null, {
    status: response.status,
  })
}
const origin = 'http://127.0.0.1:5196',
  output = 'test-results/m10'
await mkdir(output, { recursive: true })
const errors = [],
  operations = []
let loseAcknowledgement = true
const browser = await chromium.launch({ headless: true })
let lastPage
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  })
  const page = await context.newPage()
  lastPage = page
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    assert.equal(url.origin, origin)
    const body = req.postData()
    const data = body ? JSON.parse(body) : null
    if (url.pathname.endsWith('/mutate_organization')) operations.push(data)
    const response = await qaFetch(url.pathname + url.search, {
      method: req.method(),
      headers: {
        Origin: fixture.origin,
        'Content-Type': 'application/json',
        Cookie: fixture.global.cookie,
        ...(req.headers()['x-lvm-account']
          ? { 'X-LVM-Account': req.headers()['x-lvm-account'] }
          : {}),
      },
      body: body || undefined,
    })
    const text = await response.text()
    if (
      loseAcknowledgement &&
      data?.p_payload?.name === 'Ministerio recuperable QA' &&
      response.ok
    ) {
      loseAcknowledgement = false
      return route.abort('failed')
    }
    await route.fulfill({
      status: response.status,
      contentType: 'application/json',
      body: text,
    })
  })
  const chooseScope = async () => {
    await page
      .getByLabel('Ámbito organizacional')
      .selectOption(`${fixture.church}:${fixture.annex}`)
    await expect(
      page.getByRole('heading', {
        name: 'Administrar estructura',
        exact: true,
      }),
    ).toBeVisible()
    await expect(page.getByLabel('Nombre del ministerio')).toBeVisible()
  }
  const save = async () => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/data/rpc/mutate_organization') &&
          r.request().method() === 'POST',
      ),
      page
        .getByRole('button', { name: 'Guardar registro', exact: true })
        .click(),
    ])
    assert.equal(response.status(), 200)
    await expect(
      page.getByText('Cambios guardados y confirmados por el servidor.', {
        exact: true,
      }),
    ).toBeVisible()
  }
  let ready = false
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      ready = (await globalThis.fetch(origin + '/service/')).ok
    } catch {
      ready = false
    }
    if (ready) break
    await delay(250)
  }
  assert.ok(ready, 'Local QA preview must be ready')
  const previewHtml = await (
    await globalThis.fetch(origin + '/service/')
  ).text()
  const entry = /<script[^>]+src="([^"]+)"/.exec(previewHtml)?.[1]
  assert.ok(
    entry?.startsWith('/service/assets/'),
    'QA assets must match the deployed basepath',
  )
  const entryResponse = await globalThis.fetch(origin + entry)
  assert.ok(
    /javascript/.test(entryResponse.headers.get('content-type') || ''),
    'Preview must serve JavaScript rather than the SPA fallback',
  )
  await page.goto(origin + '/service/organization')
  await chooseScope()
  await page.getByLabel('Nombre del ministerio').fill('Ministerio UI QA')
  await save()
  const ministry = await page
    .getByLabel('Registro', { exact: true })
    .inputValue()
  await page.getByLabel('Tipo de registro').selectOption('team')
  await page.getByLabel('Ministerio del equipo').selectOption(ministry)
  await page.getByLabel('Nombre del equipo').fill('Equipo UI QA')
  await save()
  const team = await page.getByLabel('Registro', { exact: true }).inputValue()
  await page.getByLabel('Tipo de registro').selectOption('member')
  await page.getByLabel('Equipo del miembro').selectOption(team)
  await page.getByLabel('Miembro existente').selectOption(fixture.member.id)
  await save()
  await page.getByLabel('Función en el equipo').selectOption('responsible')
  await save()
  await expect(page.getByText(/Ana QA · Responsable · Activo/)).toBeVisible()
  await page.getByLabel('Registro', { exact: true }).selectOption('')
  await page.getByLabel('Equipo del miembro').selectOption(team)
  await page.getByLabel('Miembro existente').selectOption(fixture.second.id)
  await save()
  await page
    .getByRole('button', { name: 'Editar equipo Equipo UI QA', exact: true })
    .click()
  await page.getByLabel('Nombre del equipo').fill('Equipo UI actualizado')
  await save()
  await page
    .getByRole('button', {
      name: 'Editar ministerio Ministerio UI QA',
      exact: true,
    })
    .click()
  await page
    .getByLabel('Nombre del ministerio')
    .fill('Ministerio UI actualizado')
  await save()

  const latest = operations.at(-1)
  const competing = await qaFetch('/api/data/rpc/mutate_organization', {
    method: 'POST',
    headers: {
      Origin: fixture.origin,
      'Content-Type': 'application/json',
      Cookie: fixture.global.cookie,
      'X-LVM-Account': fixture.global.id,
    },
    body: JSON.stringify({
      ...latest,
      p_operation_id: randomUUID(),
      p_expected_revision: latest.p_expected_revision + 1,
      p_payload: { name: 'Edición otra sesión', status: 'active' },
    }),
  })
  assert.equal(competing.status, 200)
  await page
    .getByLabel('Nombre del ministerio')
    .fill('Edición local conservada')
  await page
    .getByRole('button', { name: 'Guardar registro', exact: true })
    .click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'La estructura cambió' }),
  ).toBeVisible()
  await expect(page.getByLabel('Nombre del ministerio')).toHaveValue(
    'Edición local conservada',
  )
  await page
    .getByRole('button', {
      name: 'Cargar revisión actual y conservar formulario',
    })
    .click()
  await expect(
    page.getByText(
      'Revisión actual cargada. Revisá y guardá para crear una nueva operación.',
      { exact: true },
    ),
  ).toBeVisible()
  await save()
  await page.reload()
  await chooseScope()
  await expect(
    page.getByRole('button', {
      name: 'Editar equipo Equipo UI actualizado',
      exact: true,
    }),
  ).toBeVisible()
  await expect(page.getByText(/Ana QA · Responsable · Activo/)).toBeVisible()
  await page.screenshot({ path: output + '/desktop.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(
    await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.innerWidth,
    ),
    'Mobile page must not overflow',
  )
  await page.screenshot({ path: output + '/mobile.png', fullPage: true })

  await page
    .getByLabel('Nombre del ministerio')
    .fill('Ministerio recuperable QA')
  await page
    .getByRole('button', { name: 'Guardar registro', exact: true })
    .click()
  await expect(
    page.getByText(/No se pudo confirmar la operación/),
  ).toBeVisible()
  const uncertain = operations.at(-1)
  await page.reload()
  await chooseScope()
  await expect(
    page.getByRole('button', { name: 'Reintentar operación', exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Reintentar operación', exact: true })
    .click()
  await expect(
    page.getByText('Cambios guardados y confirmados por el servidor.', {
      exact: true,
    }),
  ).toBeVisible()
  assert.deepEqual(
    operations.at(-1),
    uncertain,
    'Reload/uncertain retry must retain exact UUID and request',
  )

  for (const name of ['Ana QA', 'Mateo QA']) {
    const ministryTree = page.locator('article.organization-node').filter({
      has: page.getByRole('heading', {
        level: 4,
        name: 'Edición local conservada · Activo',
        exact: true,
      }),
    })
    await ministryTree
      .getByRole('button', {
        name: `Editar asignación de ${name}`,
        exact: true,
      })
      .click()
    await page.getByLabel('Estado del registro').selectOption('archived')
    await save()
  }
  await page
    .getByRole('button', {
      name: 'Editar equipo Equipo UI actualizado',
      exact: true,
    })
    .click()
  await page.getByLabel('Estado del registro').selectOption('archived')
  await save()
  await page
    .getByRole('button', {
      name: 'Editar ministerio Edición local conservada',
      exact: true,
    })
    .click()
  await page.getByLabel('Estado del registro').selectOption('archived')
  await save()
  await page
    .getByText('Historial organizacional (últimos 200 cambios)', {
      exact: true,
    })
    .click()
  await expect(
    page.getByText(/Ministerio: Edición local conservada/).first(),
  ).toBeVisible()
  assert.deepEqual(errors, [])
  await writeFile(
    output + '/browser-results.json',
    JSON.stringify(
      {
        passed: true,
        flow: [
          'scope',
          'ministry',
          'team',
          'existingMembers',
          'responsible',
          'edit',
          'real409',
          'reload',
          'uncertainUuidRetry',
          'archive',
          'history',
        ],
        operations: operations.map((o) => ({
          id: o.p_operation_id,
          action: o.p_action,
          entity: o.p_entity_id,
        })),
        viewports: [1440, 390],
        syntheticOnly: true,
        physicalGate: false,
      },
      null,
      2,
    ),
  )
  console.log(
    'PASS M10 browser against real disposable API: full administration, real409 recovery, exact UUID reload/retry, archive/history, 1440/390px',
  )
} catch (error) {
  await writeFile(
    output + '/failure-details.json',
    JSON.stringify(
      {
        message: error.message,
        errors,
        url: lastPage?.url(),
        body: lastPage
          ? await lastPage
              .locator('body')
              .innerText()
              .catch(() => '')
          : '',
      },
      null,
      2,
    ),
  )
  if (lastPage)
    await lastPage
      .screenshot({ path: output + '/failure.png', fullPage: true })
      .catch(() => {})
  throw error
} finally {
  await browser.close()
}
