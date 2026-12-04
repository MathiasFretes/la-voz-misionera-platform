import assert from 'node:assert/strict'
import process from 'node:process'
import console from 'node:console'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const [repository, expected] = process.argv.slice(2)
assert.equal(
  execFileSync(
    'git',
    [
      'status',
      '--porcelain',
      '--',
      'suite-api',
      'scripts/build-worship-contract-client.mjs',
      '.github/workflows/ci.yml',
    ],
    { encoding: 'utf8' },
  ).trim(),
  '',
  'Commit Service contract sources before generating provenance',
)
assert.ok(
  repository && /^[a-f0-9]{40}$/.test(expected || ''),
  'Repository and full pinned Worship SHA required',
)
const git = (...args) =>
  execFileSync('git', ['-C', repository, ...args], { encoding: 'utf8' }).trim()
assert.equal(
  git('rev-parse', 'HEAD'),
  expected,
  'Worship checkout differs from the approved contract SHA',
)
assert.equal(
  git('status', '--porcelain', '--', 'packages/core'),
  '',
  'Contract sources must be clean',
)
const files = [
  'setlists/arrangementVersions.ts',
  'setlists/worshipExchange.ts',
  'setlists/arrangementPicker.ts',
]
const output = resolve('suite-api/test/arrangement-client.mjs')
await build({
  stdin: {
    contents: files
      .map(
        (file) =>
          `export * from ${JSON.stringify(resolve(repository, 'packages/core/src', file).replaceAll('\\', '/'))}`,
      )
      .join('\n'),
    resolveDir: resolve(repository),
  },
  outfile: output,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
})
const provenance = {
  serviceSha: execFileSync('git', ['rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim(),
  worshipSha: expected,
  clientSha256: createHash('sha256')
    .update(await readFile(output))
    .digest('hex'),
  physicalGate: false,
}
await mkdir('test-results/client-contract', { recursive: true })
await writeFile(
  'test-results/client-contract/provenance.json',
  JSON.stringify(provenance, null, 2) + '\n',
)
console.log(JSON.stringify(provenance))
