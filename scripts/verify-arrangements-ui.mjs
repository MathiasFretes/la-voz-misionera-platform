import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import console from 'node:console'
import { chromium, expect } from '@playwright/test'

const clone = (value) => JSON.parse(JSON.stringify(value))
const origin = 'http://127.0.0.1:5194'
const output = new URL('../test-results/arrangements-ui/', import.meta.url)
await mkdir(output, { recursive: true })
const user = '00000000-0000-4000-9400-000000000001',
  church = '00000000-0000-4000-9400-000000000010',
  annex = '00000000-0000-4000-9400-000000000011',
  source = '00000000-0000-4000-9400-000000000020'
const original = {
  id: '00000000-0000-4000-9400-000000000030',
  sourceSongId: source,
  revision: 1,
  canEdit: true,
  document: {
    name: 'Acústico QA',
    genre: 'Adoración',
    preparation: 'new',
    links: [],
    song: {
      songId: source,
      title: 'Original LVM QA',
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
  },
}
let rows = [clone(original)],
  pendingOperation,
  uncertain = true,
  conflict = true
const writes = [],
  errors = []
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
    const request = route.request(),
      path = new URL(request.url()).pathname,
      name = path.split('/rpc/')[1]
    const data =
      request.method() === 'POST' ? request.postDataJSON() : undefined
    let json = [],
      status = 200
    if (path.endsWith('/auth/session'))
      json = {
        session: { user: { id: user, email: 'qa@example.com', role: 'admin' } },
      }
    else if (path.endsWith('/data/users')) json = [{ id: user, role: 'admin' }]
    else if (name === 'list_churches')
      json = [{ id: church, name: 'LVM QA', status: 'active', revision: 1 }]
    else if (name === 'list_annexes')
      json = [{ id: annex, name: 'Central QA', status: 'active' }]
    else if (name === 'list_song_arrangements') json = rows
    else if (name === 'get_song_arrangement_versions')
      json = [clone(rows[0]), clone(original)]
    else if (name === 'save_song_arrangement') {
      assert.equal(request.headers()['x-lvm-account'], user)
      assert.equal(data.p_church_id, church)
      assert.equal(data.p_annex_id, annex)
      writes.push(data)
      if (uncertain) {
        uncertain = false
        pendingOperation = data
        await route.abort('failed')
        return
      }
      if (pendingOperation) {
        assert.deepEqual(data, pendingOperation)
        pendingOperation = null
      }
      if (conflict) {
        conflict = false
        status = 409
        json = { message: 'Changed' }
        rows[0].revision = 2
      } else {
        json = { ...rows[0], revision: 3, document: data.p_document }
        rows = [json]
      }
    } else if (request.method() !== 'GET' && !name)
      throw new Error(`Unexpected write ${path}`)
    await route.fulfill({ status, json })
  })
  await page.goto(`${origin}/arrangements?churchId=${church}`)
  await page.getByLabel('Anexo', { exact: true }).selectOption(annex)
  await page
    .getByRole('button', { name: 'Editar Acústico QA', exact: true })
    .click()
  await page
    .getByRole('textbox', { name: 'Nombre del arreglo', exact: true })
    .fill('Acústico revisado')
  await page.getByRole('button', { name: 'Cerrar editor', exact: true }).click()
  await page.reload()
  await page.getByLabel('Anexo', { exact: true }).selectOption(annex)
  await page
    .getByRole('button', { name: 'Editar Acústico QA', exact: true })
    .click()
  await expect(
    page.getByRole('textbox', { name: 'Nombre del arreglo', exact: true }),
  ).toHaveValue('Acústico revisado')
  await page
    .getByRole('button', { name: 'Guardar nueva versión', exact: true })
    .click()
  await expect(
    page.getByText('Hay un guardado sin confirmar.', { exact: false }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Reintentar guardado', exact: true })
    .click()
  await expect(page.getByRole('alert')).toContainText('El arreglo cambió')
  await expect(
    page.getByRole('textbox', { name: 'Nombre del arreglo', exact: true }),
  ).toHaveValue('Acústico revisado')
  await page.screenshot({
    path: fileURLToPath(new URL('conflict-desktop.png', output)),
    fullPage: true,
  })
  await page
    .getByRole('button', { name: 'Consultar historial', exact: true })
    .click()
  await page
    .getByText('Versión 1 · Acústico QA · Nueva', { exact: true })
    .click()
  await page
    .getByRole('button', {
      name: 'Preparar revisión desde versión 1',
      exact: true,
    })
    .click()
  await page
    .getByRole('textbox', { name: 'Nombre del arreglo', exact: true })
    .fill('Versión elegida QA')
  await page
    .getByRole('button', { name: 'Guardar nueva versión', exact: true })
    .click()
  await expect(
    page.getByText('Nueva versión guardada.', { exact: false }),
  ).toBeVisible()
  assert.equal(writes[2].p_expected_revision, 2)
  assert.notEqual(writes[2].p_operation_id, writes[0].p_operation_id)
  assert.deepEqual(writes[2].p_document.song, original.document.song)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({
    path: fileURLToPath(new URL('catalog-mobile.png', output)),
    fullPage: true,
  })
  assert.deepEqual(errors, [])
  await writeFile(
    new URL('results.json', output),
    JSON.stringify(
      {
        passed: true,
        fixtureApi: true,
        realPostgres: false,
        recoveredDraft: true,
        uncertainRetrySameOperation: true,
        conflictPreserved: true,
        explicitHistoryChoice: true,
        originalSongUnchanged: true,
        errors,
      },
      null,
      2,
    ),
  )
  console.log(
    'PASS arrangement UI: scoped catalog, draft restart, uncertain retry, explicit conflict resolution and mobile layout',
  )
} catch (error) {
  if (lastPage)
    await writeFile(new URL('failure.html', output), await lastPage.content())
  console.error('Browser errors:', errors)
  throw error
} finally {
  await browser.close()
}
