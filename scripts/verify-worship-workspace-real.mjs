import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'

export async function verifyWorshipWorkspace({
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
  restartBrowserOffline,
}) {
  await context.addInitScript(() =>
    globalThis.localStorage.setItem('lvm.uiLanguage', 'es'),
  )
  const arrangementId = randomUUID(),
    serviceId = `qa-worship-${randomUUID()}`
  const document = {
    name: 'Acústico real',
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
              text: '😀 [literal] Cantamos en comunidad',
              chords: [{ symbol: 'G/B', index: 3 }],
            },
          ],
        },
      ],
    },
  }
  const first = await rpc('save_song_arrangement', {
    p_church_id: church,
    p_annex_id: annex,
    p_arrangement_id: arrangementId,
    p_source_song_id: published.id,
    p_document: document,
    p_expected_revision: 0,
    p_operation_id: randomUUID(),
  })
  assert.equal(first.revision, 1)
  await rpc('save_song_arrangement', {
    p_church_id: church,
    p_annex_id: annex,
    p_arrangement_id: arrangementId,
    p_source_song_id: published.id,
    p_document: {
      ...document,
      name: 'Arreglo actual',
      preparation: 'rehearsed',
    },
    p_expected_revision: 1,
    p_operation_id: randomUUID(),
  })
  const record = {
    id: serviceId,
    venue: 'QA',
    worshipAfterItemId: 'manual',
    service: {
      schemaVersion: '0.1',
      id: serviceId,
      title: 'Culto Worship QA real',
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
  const created = await api.put(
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
  assert.ok(created.ok())
  await rpc('save_service_offline_settings', {
    p_church_id: church,
    p_service_id: serviceId,
    p_annex_id: annex,
    p_rights: 'original',
    p_credit: 'Obra original QA',
    p_readings: [],
    p_expected_revision: 0,
  })
  const url = `${origin}/setlist?churchId=${church}&serviceId=${serviceId}&annexId=${annex}`
  await page.goto(url)
  await expect(
    page.getByRole('heading', { name: record.service.title }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Cargar arreglos', exact: true })
    .click()
  await expect(
    page.getByRole('button', {
      name: 'Arreglo actual · Original LVM QA real',
      exact: true,
    }),
  ).toBeVisible()
  await page.getByRole('radio', { name: 'Nueva', exact: true }).check()
  await expect(
    page.getByRole('button', {
      name: 'Arreglo actual · Original LVM QA real',
      exact: true,
    }),
  ).toHaveCount(0)
  await page.getByRole('radio', { name: 'Ensayada', exact: true }).check()
  await page.getByRole('radio', { name: 'Adoración', exact: true }).check()
  await expect(
    page.getByRole('button', {
      name: 'Arreglo actual · Original LVM QA real',
      exact: true,
    }),
  ).toBeVisible()
  checks.push(
    'Preparation and genre controls filter the real annex catalog without selecting or changing a service occurrence',
  )
  await page
    .getByRole('button', {
      name: 'Arreglo actual · Original LVM QA real',
      exact: true,
    })
    .click()
  await page
    .getByRole('button', { name: 'Acústico real · versión 1', exact: true })
    .click()
  await expect(
    page.getByText('😀 [literal] Cantamos en comunidad', { exact: false }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Agregar esta versión', exact: true })
    .click()
  await expect(page.getByRole('combobox')).toHaveCount(1)
  await page.getByRole('button', { name: 'Duplicar', exact: true }).click()
  await expect(page.getByRole('combobox')).toHaveCount(2)
  await page.getByRole('combobox').nth(1).selectOption('A')
  await page.getByRole('button', { name: published.title, exact: true }).click()
  await expect(page.getByRole('combobox')).toHaveCount(3)
  checks.push(
    'Real Worship route selected historical version 1 while revision 2 exists, duplicated and transposed it, and added a plain catalog song',
  )
  await page
    .getByRole('button', { name: 'Preparar sin conexión', exact: true })
    .click()
  await expect(
    page.getByText(
      'Esta pantalla y tu repertorio están preparados para reabrirse sin conexión en este navegador.',
      { exact: true },
    ),
  ).toBeVisible({ timeout: 65000 })
  const before = await page.evaluate(() =>
    JSON.parse(
      globalThis.localStorage.getItem(
        Object.keys(globalThis.localStorage).find((key) =>
          key.startsWith('lvm.worship.connected.v1:'),
        ),
      ),
    ),
  )
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('combobox')).toHaveCount(3)
  await expect(page.getByRole('combobox').nth(1)).toHaveValue('A')
  await page.getByRole('combobox').nth(2).selectOption('D')
  await page
    .getByRole('button', { name: 'Enviar a revisión', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Cancelar envío pendiente', exact: true }),
  ).toBeVisible()
  const queued = await page.evaluate(() =>
    JSON.parse(
      globalThis.localStorage.getItem(
        Object.keys(globalThis.localStorage).find((key) =>
          key.startsWith('lvm.worship.connected.v1:'),
        ),
      ),
    ),
  )
  assert.ok(queued.pending)
  assert.equal(queued.draft.entries[0].arrangement.revision, 1)
  assert.equal(queued.draft.entries[2].toKey, 'D')
  assert.ok(queued.generation > before.generation)
  ;({ page, context } = await restartBrowserOffline())
  await expect(page.getByRole('combobox')).toHaveCount(3)
  await expect(page.getByRole('combobox').nth(1)).toHaveValue('A')
  await expect(page.getByRole('combobox').nth(2)).toHaveValue('D')
  await expect(
    page.getByRole('button', { name: 'Cancelar envío pendiente', exact: true }),
  ).toBeVisible()
  const recoveredQueue = await page.evaluate(() =>
    JSON.parse(
      globalThis.localStorage.getItem(
        Object.keys(globalThis.localStorage).find((key) =>
          key.startsWith('lvm.worship.connected.v1:'),
        ),
      ),
    ),
  )
  assert.deepEqual(recoveredQueue, queued)
  checks.push(
    'Full Chromium shutdown/relaunch with the same QA profile restored the HttpOnly session, offline shell and exact pending UUID/generation/arrangement snapshots before reconnecting',
  )
  await context.setOffline(false)
  await expect(
    page.getByRole('button', { name: 'Cancelar envío pendiente', exact: true }),
  ).toHaveCount(0, { timeout: 20000 })
  const getExchange = async () => {
    const response = await api.get(
      `${origin}/api/churches/${church}/services/${serviceId}/worship`,
      { headers: { 'X-LVM-Account': account } },
    )
    assert.ok(response.ok())
    return response.json()
  }
  let exchange = await getExchange()
  assert.equal(exchange.revision, 1)
  assert.deepEqual(
    exchange.plan.songs.map((song) => song.key),
    ['G', 'A', 'D'],
  )
  assert.equal(
    exchange.plan.songs[1].sections[0].lines[0].chords[0].symbol,
    'A/C#',
  )
  assert.equal(
    exchange.plan.songs[1].sections[0].lines[0].text,
    document.song.sections[0].lines[0].text,
  )
  let provenance = await rpc('get_worship_arrangement_occurrences', {
    p_church_id: church,
    p_service_id: serviceId,
    p_plan_revision: 1,
  })
  assert.deepEqual(
    provenance.map((row) => [row.ordinal, row.revision]),
    [
      [1, 1],
      [2, 1],
    ],
  )
  checks.push(
    'Prepared shell reloaded with Chromium offline; pending mixed proposal reconnected to real PostgreSQL with exact historical provenance and keys G/A/D',
  )
  await page.getByRole('combobox').nth(0).selectOption('C')
  // A second authorized writer advances the proposal while this browser keeps its local edit.
  await rpc('save_worship_arrangements', {
    p_church_id: church,
    p_service_id: serviceId,
    p_selections: [{ arrangementId, revision: 2, key: 'G' }],
    p_expected_revision: 1,
    p_service_revision: 1,
    p_operation_id: randomUUID(),
  })
  await page
    .getByRole('button', { name: 'Enviar a revisión', exact: true })
    .click()
  await expect(page.getByRole('alert')).toContainText(
    'El culto o su anexo cambió',
  )
  await expect(page.getByRole('combobox').nth(0)).toHaveValue('C')
  await page
    .getByRole('button', { name: 'Cancelar envío pendiente', exact: true })
    .click()
  await page
    .getByRole('button', {
      name: 'Actualizar contexto de Service',
      exact: true,
    })
    .click()
  await expect(
    page.getByRole('button', { name: 'Enviar a revisión', exact: true }),
  ).toBeEnabled()
  await page
    .getByRole('button', { name: 'Enviar a revisión', exact: true })
    .click()
  await expect.poll(async () => (await getExchange()).revision).toBe(3)
  exchange = await getExchange()
  assert.deepEqual(
    exchange.plan.songs.map((song) => song.key),
    ['C', 'A', 'D'],
  )
  provenance = await rpc('get_worship_arrangement_occurrences', {
    p_church_id: church,
    p_service_id: serviceId,
    p_plan_revision: 3,
  })
  assert.deepEqual(
    provenance.map((row) => row.revision),
    [1, 1],
  )
  checks.push(
    'A concurrent writer caused HTTP 409; explicit cancellation/context refresh retained local edits and pinned historical versions in revision 3',
  )
  const downloadEvent = page.waitForEvent('download')
  await page
    .getByRole('button', { name: 'Descargar WorshipPlan', exact: true })
    .click()
  const download = await downloadEvent
  const planFile = join(output, 'downloaded-worship-plan.json')
  await download.saveAs(planFile)
  assert.deepEqual(JSON.parse(await readFile(planFile, 'utf8')), exchange.plan)
  const applied = await api.post(
    `${origin}/api/churches/${church}/services/${serviceId}/worship/apply`,
    {
      headers: {
        Origin: origin,
        'X-LVM-Account': account,
        'X-LVM-Operation': randomUUID(),
      },
      data: { revision: 3, serviceRevision: 1 },
    },
  )
  assert.ok(applied.ok())
  const approved = await applied.json()
  await writeFile(
    join(output, 'complete-service-for-presenter.json'),
    JSON.stringify(approved.service, null, 2),
  )
  assert.equal(approved.service.items.length, 4)
  assert.deepEqual(approved.service.items[0], record.service.items[0])
  assert.deepEqual(
    approved.service.items.slice(1).map((item) => item.song.key),
    ['C', 'A', 'D'],
  )
  checks.push(
    'Real Service incorporation retained its manual announcement and applied all three musical occurrences',
  )
  await page.screenshot({
    path: join(output, 'worship-desktop.png'),
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .getByRole('searchbox', { name: 'Buscar canciones comunes', exact: true })
    .scrollIntoViewIfNeeded()
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= globalThis.innerWidth,
    ),
  )
  await page.screenshot({
    path: join(output, 'worship-mobile.png'),
    fullPage: true,
  })
  const legacyKey = `lvm.worship.service-draft.v1:${JSON.stringify([account, church, serviceId])}:${randomUUID()}`
  const legacyRaw = JSON.stringify({
    name: 'Ensayo anterior QA',
    serviceDate: null,
    entries: [
      {
        songId: published.id,
        sourceSong: {
          id: published.id,
          title: published.title,
          originalKey: 'G',
          chordpro_content: '[G/B]Contenido anterior original',
        },
        toKey: 'A',
        notes: 'Recordar entrada suave',
        sectionOrderText: '1',
      },
    ],
  })
  await page.evaluate(
    ({ key, raw }) => globalThis.localStorage.setItem(key, raw),
    { key: legacyKey, raw: legacyRaw },
  )
  await page
    .getByRole('button', { name: 'Recuperar borrador anterior', exact: true })
    .click()
  await page
    .getByRole('button', { name: 'Ensayo anterior QA · 1', exact: true })
    .click()
  await expect(page.getByRole('combobox')).toHaveCount(3)
  await expect(
    page
      .getByRole('region', { name: 'Vista previa de recuperación' })
      .getByText('Recordar entrada suave'),
  ).toBeVisible()
  await page
    .getByRole('button', {
      name: 'Copiar este borrador al repertorio actual',
      exact: true,
    })
    .click()
  await expect(page.getByRole('combobox')).toHaveCount(1)
  await expect(page.getByRole('combobox')).toHaveValue('A')
  await expect(
    page.getByText('Recordar entrada suave', { exact: true }),
  ).toBeVisible()
  assert.equal(
    await page.evaluate(
      (key) => globalThis.localStorage.getItem(key),
      legacyKey,
    ),
    legacyRaw,
  )
  const recovered = await page.evaluate(() =>
    JSON.parse(
      globalThis.localStorage.getItem(
        Object.keys(globalThis.localStorage).find((key) =>
          key.startsWith('lvm.worship.connected.v1:'),
        ),
      ),
    ),
  )
  assert.equal(recovered.pending, null)
  assert.equal(
    recovered.draft.entries[0].snapshot.sections[0].lines[0].chords[0].symbol,
    'A/C#',
  )
  assert.equal(recovered.draft.entries[0].notes, 'Recordar entrada suave')
  assert.equal(recovered.draft.entries[0].arrangement, undefined)
  assert.deepEqual((await getExchange()).plan, exchange.plan)
  await page.reload()
  await expect(page.getByRole('combobox')).toHaveValue('A')
  await expect(
    page.getByText('Recordar entrada suave', { exact: true }),
  ).toBeVisible()
  checks.push(
    'Explicit legacy draft preview/replacement preserved source bytes, local notes and transposed snapshot across reload without sending or changing the approved server proposal',
  )
  ;({ page, context } = await restartBrowserOffline())
  await expect(page.getByRole('combobox')).toHaveValue('A')
  await expect(
    page.getByText('Recordar entrada suave', { exact: true }),
  ).toBeVisible()
  const afterRestart = await page.evaluate(
    (key) => ({
      original: globalThis.localStorage.getItem(key),
      journal: JSON.parse(
        globalThis.localStorage.getItem(
          Object.keys(globalThis.localStorage).find((name) =>
            name.startsWith('lvm.worship.connected.v1:'),
          ),
        ),
      ),
    }),
    legacyKey,
  )
  assert.equal(afterRestart.original, legacyRaw)
  assert.deepEqual(afterRestart.journal, recovered)
  await context.setOffline(false)
  assert.deepEqual((await getExchange()).plan, exchange.plan)
  checks.push(
    'A second full Chromium restart offline preserved the recovered local draft, private notes and original source bytes without queuing or changing the approved server plan',
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .getByText('Recordar entrada suave', { exact: true })
    .scrollIntoViewIfNeeded()
  await page.screenshot({
    path: join(output, 'recovered-draft-mobile.png'),
    fullPage: true,
  })
  await page.goto(`${origin}/songs`)
  await page.getByText('Filtros musicales', { exact: true }).click()
  await page
    .getByRole('searchbox', { name: 'Autor o artista', exact: true })
    .fill('PEREZ jose')
  await expect(
    page.getByRole('option', { name: new RegExp(published.title) }),
  ).toBeVisible()
  await page
    .getByRole('searchbox', { name: 'Autor o artista', exact: true })
    .fill('Autor inexistente QA')
  await expect(
    page.getByRole('option', { name: new RegExp(published.title) }),
  ).toHaveCount(0)
  await page
    .getByRole('button', { name: 'Restablecer filtros musicales', exact: true })
    .click()
  await expect(
    page.getByRole('searchbox', { name: 'Autor o artista', exact: true }),
  ).toHaveValue('')
  await expect(
    page.getByRole('option', { name: new RegExp(published.title) }),
  ).toBeVisible()
  await page.screenshot({
    path: join(output, 'author-filter-mobile.png'),
    fullPage: true,
  })
  checks.push(
    'The real catalog filters its PostgreSQL author Jose/Perez independently of title search, rejects an unmatched author and resets on the actual controls',
  )
  await page.goto(`${origin}/portal/editor`)
  await page
    .getByRole('button', { name: 'Importar varias canciones', exact: true })
    .click()
  await expect(
    page.getByRole('button', { name: 'Elegir archivos', exact: true }),
  ).toBeEnabled()
  const importTitle = `Importación privada QA ${randomUUID()}`
  const importRows = [
    {
      title: published.title,
      artist: 'José Pérez',
      default_key: 'G',
      tags: ['QA'],
      chordpro_content: '[G]Letra duplicada de prueba',
    },
    {
      title: importTitle,
      artist: 'Autor QA',
      default_key: 'D',
      tags: ['QA'],
      chordpro_content: '[D/F#]Nueva canción privada original para este ensayo',
    },
    {
      title: '',
      default_key: 'G',
      tags: ['QA'],
      chordpro_content: '[G]Sin título',
    },
  ]
  const importFile = join(output, 'bulk-input.json')
  await writeFile(importFile, JSON.stringify(importRows))
  await page.locator('input[type=file][multiple]').setInputFiles(importFile)
  await expect(
    page.getByRole('checkbox', { name: `1. ${published.title}`, exact: true }),
  ).not.toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: `2. ${importTitle}`, exact: true }),
  ).toBeChecked()
  await expect(
    page.getByRole('checkbox', { name: '3. bulk-input.json', exact: true }),
  ).toBeDisabled()
  await page
    .getByRole('button', {
      name: 'Crear borradores seleccionados',
      exact: true,
    })
    .click()
  await expect(
    page.getByRole('link', { name: 'Abrir borrador', exact: true }),
  ).toHaveCount(1)
  const batch = await page.evaluate(() =>
    JSON.parse(
      globalThis.localStorage.getItem(
        Object.keys(globalThis.localStorage).find((key) =>
          key.startsWith('lvm.song-import.v1:'),
        ),
      ),
    ),
  )
  assert.equal(batch.items.length, 1)
  assert.equal(batch.items[0].saved, true)
  const importedId = batch.items[0].draftId
  const personalResponse = await api.get(
    `${origin}/api/data/personal_songs?id=eq.${importedId}&select=id,title,owner_id,status,chordpro_content`,
    { headers: { 'X-LVM-Account': account } },
  )
  assert.ok(personalResponse.ok())
  const privateRows = await personalResponse.json()
  assert.equal(privateRows.length, 1)
  assert.equal(privateRows[0].owner_id, account)
  assert.equal(privateRows[0].status, 'draft')
  assert.equal(privateRows[0].title, importTitle)
  const publicResponse = await api.get(
    `${origin}/api/data/songs?title=eq.${encodeURIComponent(importTitle)}&select=id`,
    { headers: { 'X-LVM-Account': account } },
  )
  assert.ok(publicResponse.ok())
  assert.deepEqual(await publicResponse.json(), [])
  await page.reload()
  await page
    .getByRole('button', { name: 'Importar varias canciones', exact: true })
    .click()
  await expect(
    page.getByRole('link', { name: 'Abrir borrador', exact: true }),
  ).toHaveAttribute('href', `/portal/editor?p=${importedId}`)
  await expect(
    page.getByRole('button', {
      name: 'Reintentar filas pendientes',
      exact: true,
    }),
  ).toBeDisabled()
  await page.screenshot({
    path: join(output, 'bulk-import-mobile.png'),
    fullPage: true,
  })
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= globalThis.innerWidth,
    ),
    'Bulk import must remain usable without horizontal overflow at 390 px',
  )
  checks.push(
    'Bulk preview rejected the invalid row, left the duplicate unchecked, created exactly one private PostgreSQL draft and recovered the confirmed batch after reload without publishing',
  )
  const readingBody = '[C6/9/E]Texto original para lectura musical'
  const readingSong = (
    await rpc('mutate_editor_song', {
      p_operation_id: randomUUID(),
      p_action: 'save_published',
      p_song_id: null,
      p_personal_song_id: null,
      p_payload: {
        title: `Lectura musical QA ${randomUUID()}`,
        default_key: 'C',
        tags: ['QA'],
        chordpro_content: readingBody,
      },
    })
  ).row
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(`${origin}/songs?q=${encodeURIComponent(readingSong.title)}`)
  await page
    .getByRole('option', { name: new RegExp(readingSong.title) })
    .click()
  const chordLine = () => page.locator('.songpage__sheet .chord-layer').first()
  await expect(chordLine()).toContainText('C6/9/E')
  await page.getByText('Lectura de acordes', { exact: true }).click()
  await page
    .getByRole('checkbox', {
      name: 'Grados relativos al tono seleccionado',
      exact: true,
    })
    .check()
  await expect(chordLine()).toContainText('1(6/9)/3')
  await page
    .getByRole('checkbox', {
      name: 'Simplificar extensiones de acordes',
      exact: true,
    })
    .check()
  await expect(chordLine()).toContainText('1/3')
  await page
    .getByRole('checkbox', {
      name: 'Grados relativos al tono seleccionado',
      exact: true,
    })
    .uncheck()
  await expect(chordLine()).toContainText('C/E')
  await page.reload()
  await expect(chordLine()).toContainText('C/E')
  const unchanged = await api.get(
    `${origin}/api/data/songs?id=eq.${readingSong.id}&select=chordpro_content`,
    { headers: { 'X-LVM-Account': account } },
  )
  assert.ok(unchanged.ok())
  assert.equal((await unchanged.json())[0].chordpro_content, readingBody)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({
    path: join(output, 'reading-options-mobile.png'),
    fullPage: true,
  })
  checks.push(
    'Actual reading controls render C6/9/E as relative 1(6/9)/3 and optional simplified 1/3 or C/E; preferences survive reload while PostgreSQL retains the exact original chart',
  )
}
