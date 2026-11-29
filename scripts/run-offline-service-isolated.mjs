import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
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
  passed = true
  console.log(log.slice(-15000))
} catch (error) {
  await writeFile(
    join(output, 'failure.log'),
    `${error.stdout || ''}\n${error.stderr || error.message}`,
  )
  throw new Error(`Isolated offline QA failed; see ${output}`, {
    cause: new Error(`exit ${error.status ?? 'unknown'}`),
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
