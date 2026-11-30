import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir, cp, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import process from 'node:process'
import console from 'node:console'
import { setTimeout } from 'node:timers'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { _electron as electron } from '../node_modules/playwright/index.mjs'
import { expect } from '../node_modules/@playwright/test/index.mjs'

export async function verifyPresenter(serviceFile, folder, mark) {
  const root = fileURLToPath(new URL('../../LVM Presenter/', import.meta.url))
  const settings = join(folder, 'settings'),
    data = join(folder, 'data'),
    runtime = join(folder, 'runtime')
  await mkdir(settings, { recursive: true })
  await mkdir(data, { recursive: true })
  assert.ok(
    !existsSync(join(runtime, 'public')),
    'Keep prior QA evidence; runtime must be new',
  )
  await cp(join(root, 'public'), join(runtime, 'public'), { recursive: true })
  const htmlPath = join(runtime, 'public/index.html'),
    html = await readFile(htmlPath, 'utf8')
  assert.ok(
    html.includes(
      '<script type="module" src="/src/frontend/main.ts"></script>',
    ),
  )
  await writeFile(
    htmlPath,
    html.replace(
      '<script type="module" src="/src/frontend/main.ts"></script>',
      '<script type="module" crossorigin src="./build/bundle.js"></script><link rel="stylesheet" href="./build/bundle.css">',
    ),
  )
  await writeFile(
    join(runtime, 'package.json'),
    JSON.stringify({
      name: 'lvm-presenter-qa',
      version: '1.6.6-beta.3',
      main: join(root, 'build/electron/index.js'),
    }),
  )
  await writeFile(
    join(settings, 'config.json'),
    JSON.stringify({ loaded: false, dataPath: data }),
  )
  const executablePath = join(root, 'node_modules/electron/dist/electron.exe')
  assert.ok(
    existsSync(executablePath) &&
      existsSync(join(root, 'build/electron/index.js')) &&
      existsSync(join(root, 'public/index.html')),
    'Existing compiled Presenter must be available',
  )
  const service = JSON.parse(await readFile(serviceFile, 'utf8')),
    song = service.items.find((i) => i.kind === 'SONG').song,
    lyric = song.sections.at(-1).lines[0].text
  let app, window, pid
  const logs = []
  const environment = {
    ...process.env,
    NODE_ENV: 'production',
    FS_MOCK_STORE_PATH: settings,
    APPDATA: join(folder, 'Roaming'),
    LOCALAPPDATA: join(folder, 'Local'),
    LVM_NDI_OUTPUT_ID: '',
  }
  async function launch() {
    app = await electron.launch({
      executablePath,
      args: [`--user-data-dir=${join(folder, 'chromium')}`, runtime],
      cwd: runtime,
      env: environment,
      timeout: 90000,
    })
    pid = app.process()?.pid
    app.process().stdout?.on('data', (v) => logs.push(v.toString()))
    app.process().stderr?.on('data', (v) => logs.push(v.toString()))
    const actual = JSON.parse(
      await readFile(join(settings, 'config.json'), 'utf8'),
    )
    assert.equal(
      resolve(actual.dataPath),
      resolve(data),
      'Presenter must use only the explicit QA data directory',
    )
    await app.evaluate(({ session }) =>
      session.defaultSession.webRequest.onBeforeRequest(
        { urls: ['http://*/*', 'https://*/*'] },
        (_details, callback) => callback({ cancel: true }),
      ),
    )
    await expect
      .poll(() => app.windows().some((w) => w.url().includes('index.html')), {
        timeout: 30000,
      })
      .toBe(true)
    window = await app
      .evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .filter((w) => w.webContents.getURL().includes('index.html'))
          .map((w) => w.webContents.id),
      )
      .then(async () => {
        for (const w of app.windows())
          if (
            w.url().includes('index.html') &&
            (await w.locator('.popup button.start, .top').count())
          )
            return w
        return app.windows().find((w) => w.url().includes('index.html'))
      })
    await window
      .locator('.popup button.start, .top')
      .first()
      .waitFor({ timeout: 30000 })
  }
  async function close() {
    if (!app) return
    await Promise.race([
      app
        .evaluate((_electron, root) => {
          const path = process.getBuiltinModule('node:path'),
            req = process
              .getBuiltinModule('node:module')
              .createRequire(path.join(root, 'build/electron/index.js'))
          void req(path.join(root, 'build/electron/utils/close.js')).exitApp()
        }, root)
        .catch(() => {}),
      new Promise((r) => setTimeout(r, 3000)),
    ])
    await Promise.race([
      app.close().catch(() => {}),
      new Promise((r) => setTimeout(r, 5000)),
    ])
    if (pid) {
      try {
        process.kill(pid, 0)
        execFileSync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], {
          stdio: 'ignore',
        })
      } catch {
        /* The QA process already exited. */
      }
    }
    app = null
  }
  try {
    await launch()
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [folder],
      })
    }, data)
    const setup = window.locator('.popup button.start')
    if (await setup.count()) {
      const popup = window.locator('.popup')
      await popup.locator('.dropdown-trigger').first().click()
      await popup
        .locator('li[role=option]')
        .filter({ hasText: 'English' })
        .first()
        .click()
      await popup.locator('.button-trigger').first().click()
      await setup.click()
      await window
        .locator('#guideButtons')
        .getByText('Skip')
        .click({ timeout: 30000 })
      await window
        .locator('#guideButtons')
        .waitFor({ state: 'hidden', timeout: 15000 })
      await expect
        .poll(async () => existsSync(join(settings, 'templates.json')), {
          timeout: 15000,
        })
        .toBe(true)
      await window
        .locator('.popup')
        .waitFor({ state: 'hidden', timeout: 10000 })
    }
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      })
    }, serviceFile)
    await window.locator('.addButton').first().click()
    await window.locator('.addMenu').getByText('Import').click()
    await expect(window.locator('.popup').getByText('Imported!')).toBeVisible({
      timeout: 30000,
    })
    await window.locator('.popup button').first().click()
    await window.getByText(service.title).first().click()
    await expect(window.getByText(song.title).first()).toBeVisible()
    await expect
      .poll(
        async () => {
          await window.keyboard.press('Control+s')
          try {
            const stored = JSON.parse(
              await readFile(join(settings, 'projects.json'), 'utf8'),
            )
            return Object.values(stored.projects || {}).some(
              (p) =>
                p.name === service.title &&
                p.shows?.length === service.items.length,
            )
          } catch {
            return false
          }
        },
        { timeout: 30000, intervals: [2000] },
      )
      .toBe(true)
    const saved = JSON.parse(
        await readFile(join(settings, 'projects.json'), 'utf8'),
      ),
      project = Object.values(saved.projects).find(
        (p) => p.name === service.title,
      )
    assert.deepEqual(
      project.shows.map((s) => s.data?.lvmServiceKind),
      service.items.map((i) => i.kind),
    )
    assert.equal(
      new Set(project.shows.map((s) => s.id)).size,
      service.items.length,
    )
    await writeFile(
      join(folder, 'imported-project-evidence.json'),
      JSON.stringify(
        {
          name: project.name,
          itemKinds: project.shows.map((s) => s.data?.lvmServiceKind),
          itemCount: project.shows.length,
          uniqueIds: true,
        },
        null,
        2,
      ),
    )
    const storedShows = new Map()
    for (const file of await readdir(join(data, 'Shows')))
      if (file.endsWith('.show')) {
        const [id, show] = JSON.parse(
          await readFile(join(data, 'Shows', file), 'utf8'),
        )
        storedShows.set(id, show)
      }
    for (let index = 0; index < service.items.length; index++) {
      const item = service.items[index],
        show = storedShows.get(project.shows[index].id)
      assert.ok(
        show,
        'Every imported occurrence must have its own persisted show',
      )
      const actual = Object.values(show.slides)
        .flatMap((slide) => slide.items.flatMap((item) => item.lines))
        .map((line) => ({
          text: line.text.map((part) => part.value).join(''),
          chords: (line.chords || []).map((chord) => ({
            symbol: chord.key,
            index: chord.pos,
          })),
        }))
      if (item.kind === 'SONG') {
        assert.equal(show.meta.key, item.song.key)
        assert.deepEqual(
          actual,
          item.song.sections.flatMap((section) => section.lines),
        )
      } else if (item.kind === 'ANNOUNCEMENT')
        assert.deepEqual(
          actual.map((line) => line.text),
          [item.announcement.title, item.announcement.body],
        )
    }
    await writeFile(
      join(folder, 'musical-integrity.json'),
      JSON.stringify(
        {
          allOccurrencesVerified: true,
          keys: service.items
            .filter((item) => item.kind === 'SONG')
            .map((item) => item.song.key),
          literalLyricsAndChordOffsetsPreserved: true,
          manualAnnouncementsPreserved: true,
        },
        null,
        2,
      ),
    )
    await close()
    await launch()
    await window.getByText(service.title).first().click()
    await window.getByText(song.title).first().click()
    await window.getByText(lyric).first().click()
    await expect(
      window.locator('.previewOutput').getByText(lyric).first(),
    ).toBeVisible({ timeout: 30000 })
    await window.screenshot({
      path: join(folder, 'offline-preview.png'),
      fullPage: true,
    })
    const hashes = {}
    for (const file of ['build/electron/index.js', 'public/build/bundle.js'])
      hashes[file] = createHash('sha256')
        .update(await readFile(join(root, file)))
        .digest('hex')
    await writeFile(
      join(folder, 'results.json'),
      JSON.stringify(
        {
          passed: true,
          serviceFileSha256: createHash('sha256')
            .update(await readFile(serviceFile))
            .digest('hex'),
          presenterArtifacts: hashes,
          profileIsolated: true,
          networkBlocked: true,
          restarted: true,
          previewVerified: true,
          physicalProjectorOrNDI: false,
          installedSignedRelease: false,
        },
        null,
        2,
      ),
    )
    mark(
      'Real Windows Electron Presenter imports the downloaded Service file, preserves all items, saves, restarts offline and displays lyrics in preview',
    )
  } catch (error) {
    await window
      ?.screenshot({ path: join(folder, 'failure.png'), fullPage: true })
      .catch(() => {})
    throw error
  } finally {
    await writeFile(join(folder, 'electron.log'), logs.join(''))
    await close()
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const folder = join('D:/lvm-qa', 'arrangement-presenter-' + randomUUID())
  await verifyPresenter(resolve(process.argv[2]), folder, (value) =>
    console.log(value),
  )
  console.log('Evidence: ' + folder)
}
