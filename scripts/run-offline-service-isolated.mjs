import assert from 'node:assert/strict'
import console from 'node:console'
import { execFileSync } from 'node:child_process'
import { randomUUID, createHash } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const runId = randomUUID(),
  remote = `/tmp/lvm-offline-qa-${runId}`,
  local = await mkdtemp(join(tmpdir(), 'lvm-offline-qa-'))
assert.match(remote, /^\/tmp\/lvm-offline-qa-[a-f0-9-]{36}$/)
const output = join(root, 'test-results/offline-service', runId)
await mkdir(output, { recursive: true })
const archive = join(local, 'source.tar')
const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim()
assert.equal(
  execFileSync('git', ['status', '--porcelain', '--', 'suite-api'], {
    cwd: root,
    encoding: 'utf8',
  }).trim(),
  '',
  'Commit API sources before running isolated QA',
)
execFileSync(
  'git',
  ['archive', '--format=tar', '-o', archive, 'HEAD', 'suite-api'],
  { cwd: root },
)
const clientRoot = resolve(root, '../LVM Worship')
assert.equal(
  execFileSync('git', ['status', '--porcelain'], {
    cwd: clientRoot,
    encoding: 'utf8',
  }).trim(),
  '',
  'Commit the Worship candidate before the joint QA gate',
)
const clientCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: clientRoot,
  encoding: 'utf8',
}).trim()
const clientSource = join(
  clientRoot,
  'packages/core/src/setlists/servicePackages.ts',
)
const clientSourceSha256 = createHash('sha256')
  .update(await readFile(clientSource))
  .digest('hex')
const extra = join(local, 'client')
const bundledClient = join(extra, 'suite-api/test/offline-client.mjs')
await mkdir(dirname(bundledClient), { recursive: true })
await build({
  entryPoints: [clientSource],
  outfile: bundledClient,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
})
const nativeSources = {
  nativeServicePackages: 'apps/mobile/src/lib/nativeServicePackages.ts',
  nativePackageAccess: 'apps/mobile/src/lib/nativePackageAccess.ts',
  packageFileStorage: 'apps/mobile/src/lib/packageFileStorage.ts',
  deviceBackend: 'apps/mobile/src/lib/deviceBackend.ts',
  serviceSongDocument: 'packages/core/src/songs/serviceSongDocument.ts',
  worshipExchange: 'packages/core/src/setlists/worshipExchange.ts',
  offlineWorshipEditor: 'apps/mobile/src/lib/offlineWorshipEditor.ts',
}
const nativeSourceSha256 = {}
for (const [name, path] of Object.entries(nativeSources)) {
  nativeSourceSha256[name] = createHash('sha256')
    .update(await readFile(join(clientRoot, path)))
    .digest('hex')
}
await build({
  stdin: {
    contents: Object.values(nativeSources)
      .map(
        (path) =>
          `export * from ${JSON.stringify(join(clientRoot, path).replaceAll('\\', '/'))}`,
      )
      .join('\n'),
    resolveDir: clientRoot,
    sourcefile: 'native-package-client-entry.ts',
    loader: 'ts',
  },
  outfile: join(extra, 'suite-api/test/native-package-client.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
})
execFileSync('tar', [
  '-rf',
  archive,
  '-C',
  extra,
  'suite-api/test/offline-client.mjs',
  'suite-api/test/native-package-client.mjs',
])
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
    { input: script, encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 },
  )
let created = false,
  passed = false
try {
  ssh(
    `set -eu\ntest ! -e '${remote}'\nmkdir -m 700 '${remote}'\nmkdir '${remote}/source'\n`,
  )
  created = true
  execFileSync('scp', ['-q', archive, `hostinger-vps:${remote}/source.tar`])
  const log = ssh(
    `set -eu\ntar -xf '${remote}/source.tar' -C '${remote}/source'\ncd '${remote}/source'\nsh suite-api/test/run-isolated.sh\n`,
  )
  await writeFile(join(output, 'integration.log'), log)
  assert.ok(log.includes('Real API/PostgreSQL manifest'))
  assert.ok(
    log.includes('Worship client core against real API/PostgreSQL'),
    'The joint client gate must actually execute',
  )
  assert.ok(
    log.includes('Native package client against real API/PostgreSQL'),
    'The native package gate must execute',
  )
  passed = true
  console.log(log.slice(-15000))
} catch (error) {
  await writeFile(
    join(output, 'failure.log'),
    `${error.stdout || ''}\n${error.stderr || error.message}`,
  )
  throw new Error(`Isolated offline QA failed; see ${output}`, {
    cause: error,
  })
} finally {
  let cleaned = false
  if (created) {
    ssh(`set -eu\ntest -d '${remote}'\nrm -rf -- '${remote}'\n`)
    cleaned = true
  }
  await writeFile(
    join(output, 'report.json'),
    JSON.stringify(
      {
        runId,
        commit,
        clientCommit,
        clientSourceSha256,
        nativeSourceSha256,
        passed,
        productionAccess: false,
        qaRoot: remote,
        temporarySourceRemoved: cleaned,
      },
      null,
      2,
    ) + '\n',
  )
  assert.ok(
    resolve(local).startsWith(resolve(tmpdir()) + '\\') ||
      resolve(local).startsWith(resolve(tmpdir()) + '/'),
  )
  assert.ok(local.includes('lvm-offline-qa-'))
  await rm(local, { recursive: true, force: true })
}
console.log(`Evidence: ${output}`)
