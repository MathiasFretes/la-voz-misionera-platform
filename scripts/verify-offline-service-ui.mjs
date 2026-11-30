import assert from 'node:assert/strict'
import console from 'node:console'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import { chromium, expect } from '@playwright/test'
const origin = 'http://127.0.0.1:5193',
  output = new URL('../test-results/offline-service-ui/', import.meta.url)
await mkdir(output, { recursive: true })
const church = '00000000-0000-4000-8000-000000000011',
  admin = '00000000-0000-4000-8000-000000000001',
  member = '00000000-0000-4000-8000-000000000002'
const service = JSON.parse(
  await readFile(
    new URL('../fixtures/platform-service.json', import.meta.url),
    'utf8',
  ),
)
const churches = [
    { id: church, name: 'LVM QA', status: 'active', revision: 1 },
  ],
  people = [
    {
      id: admin,
      display_name: 'Administración QA',
      email: 'admin@example.com',
      role: 'admin',
    },
    {
      id: member,
      display_name: 'Músico QA',
      email: 'member@example.com',
      role: 'user',
    },
  ]
const annexes = [],
  members = [],
  writes = [],
  errors = []
let settings = null
const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      name = url.pathname.split('/rpc/')[1],
      data = request.postDataJSON()
    let json = []
    if (url.pathname.endsWith('/auth/session'))
      json = { session: { user: people[0] } }
    else if (
      url.pathname.endsWith('/data/users') ||
      name === 'list_suite_accounts'
    )
      json = people
    else if (name === 'list_churches') json = churches
    else if (name === 'list_church_memberships')
      json = [
        {
          user_id: member,
          display_name: 'Músico QA',
          role: 'leader',
          status: 'active',
          revision: 1,
        },
      ]
    else if (name === 'list_annexes') json = annexes
    else if (name === 'list_annex_memberships') json = members
    else if (name === 'get_service_offline_settings') json = settings
    else if (name === 'save_annex') {
      assert.equal(data.p_church_id, church)
      assert.equal(data.p_expected_revision, 0)
      json = {
        id: data.p_id,
        church_id: church,
        name: data.p_name,
        status: data.p_status,
        revision: 1,
      }
      annexes.push(json)
      writes.push(name)
    } else if (name === 'save_annex_membership') {
      assert.equal(data.p_annex_id, annexes[0].id)
      assert.equal(data.p_user_id, member)
      json = { user_id: member, status: data.p_status, revision: 1 }
      members.push(json)
      writes.push(name)
    } else if (name === 'save_service_offline_settings') {
      assert.equal(data.p_service_id, service.id)
      assert.equal(data.p_annex_id, annexes[0].id)
      assert.equal(data.p_readings.length, 1)
      settings = {
        annex_id: data.p_annex_id,
        rights: data.p_rights,
        credit: data.p_credit,
        readings: data.p_readings,
        revision: 1,
      }
      json = settings
      writes.push(name)
    } else if (url.pathname === `/api/churches/${church}/services`)
      json = [{ id: service.id, venue: 'QA', service, revision: 1 }]
    else if (!['GET', 'HEAD'].includes(request.method()) && !name)
      throw new Error(`Unexpected write ${url.pathname}`)
    await route.fulfill({ json })
  })
  await page.goto(`${origin}/admin`)
  await page.getByLabel('Iglesia', { exact: true }).selectOption(church)
  const annex = page.getByRole('region', { name: 'Anexos', exact: true })
  await annex.getByLabel('Nombre del anexo').fill('Anexo QA Norte')
  await annex
    .getByRole('button', { name: 'Guardar anexo', exact: true })
    .click()
  await annex.getByLabel('Miembro del anexo').selectOption(member)
  await annex
    .getByRole('button', { name: 'Autorizar en este anexo', exact: true })
    .click()
  await expect(
    annex.getByText('Músico QA · Activo', { exact: true }),
  ).toBeVisible()
  await page.goto(`${origin}/services/${service.id}?churchId=${church}`)
  await page
    .getByText('Preparar paquete de culto sin conexión', { exact: true })
    .click()
  const panel = page.getByRole('region', {
    name: 'Paquete de culto sin conexión',
    exact: true,
  })
  await panel.getByLabel('Anexo del culto').selectOption(annexes[0].id)
  await panel
    .getByLabel('Créditos y constancia de autorización')
    .fill('Material original institucional de QA')
  await panel
    .getByRole('button', {
      name: 'Agregar lectura complementaria',
      exact: true,
    })
    .click()
  for (const [label, value] of [
    ['Referencia', 'Capítulo original QA'],
    ['Versión', 'Original de QA'],
    ['Fuente y permiso', 'Autoría LVM QA'],
    ['Texto completo', 'Capítulo completo escrito para QA.'],
  ])
    await panel.getByLabel(label, { exact: true }).fill(value)
  await panel
    .getByRole('button', { name: 'Autorizar paquete del culto', exact: true })
    .click()
  const link = panel.getByRole('link', {
    name: 'Preparar y leer el culto sin conexión en Worship',
  })
  await expect(link).toHaveAttribute(
    'href',
    `/offline-service?churchId=${church}&annexId=${annexes[0].id}&serviceId=${service.id}`,
  )
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    assert.ok(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
      ),
    )
    await page.screenshot({
      path: fileURLToPath(new URL(`service-settings-${width}.png`, output)),
      fullPage: true,
    })
  }
  assert.deepEqual(writes, [
    'save_annex',
    'save_annex_membership',
    'save_service_offline_settings',
  ])
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify(
      {
        productionAccess: false,
        api: 'fixture; PostgreSQL permissions tested separately',
        writes,
        errors,
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
  await writeFile(
    new URL('report.json', output),
    JSON.stringify(
      {
        productionAccess: false,
        api: 'fixture; PostgreSQL permissions tested separately',
        writes,
        errors,
      },
      null,
      2,
    ) + '\n',
  )
}
