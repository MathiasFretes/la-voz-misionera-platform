import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import { inspectNativeElf } from './native-android-alignment.mjs'

function elf({
  alignment = 16384,
  relroEnd = 49152,
  loadEnd = 65536,
  includeRelro = true,
} = {}) {
  const count = includeRelro ? 2 : 1
  const bytes = Buffer.alloc(64 + count * 56)
  Buffer.from([0x7f, 0x45, 0x4c, 0x46, 2, 1]).copy(bytes)
  bytes.writeBigUInt64LE(64n, 32)
  bytes.writeUInt16LE(56, 54)
  bytes.writeUInt16LE(count, 56)
  bytes.writeUInt32LE(1, 64)
  bytes.writeUInt32LE(6, 68)
  bytes.writeBigUInt64LE(BigInt(loadEnd), 104)
  bytes.writeBigUInt64LE(BigInt(alignment), 112)
  if (includeRelro) {
    bytes.writeUInt32LE(0x6474e552, 120)
    bytes.writeBigUInt64LE(32768n, 136)
    bytes.writeBigUInt64LE(BigInt(relroEnd - 32768), 160)
  }
  return bytes
}
test('accepts 16 KB LOAD segments and aligned RELRO', () => {
  assert.deepEqual(inspectNativeElf(elf()), {
    loadAlignments: ['16384'],
    loadAligned: true,
    relroAligned: true,
  })
})
test('rejects a 4 KB native library even if APK ZIP alignment passes', () => {
  assert.equal(inspectNativeElf(elf({ alignment: 4096 })).loadAligned, false)
})
test('distinguishes RELRO followed by writable data from an exclusive LOAD ending', () => {
  assert.equal(inspectNativeElf(elf({ relroEnd: 36864 })).relroAligned, false)
  assert.equal(
    inspectNativeElf(elf({ relroEnd: 36864, loadEnd: 36864 })).relroAligned,
    true,
  )
  assert.equal(
    inspectNativeElf(elf({ relroEnd: 36864, loadEnd: 36800 })).relroAligned,
    true,
  )
  assert.equal(
    inspectNativeElf(elf({ includeRelro: false })).relroAligned,
    true,
  )
})
test('refuses writable data from another LOAD sharing the rounded RELRO page', () => {
  const original = elf({ relroEnd: 36864, loadEnd: 36864 })
  const bytes = Buffer.alloc(original.length + 56)
  original.copy(bytes)
  bytes.writeUInt16LE(3, 56)
  const start = original.length
  bytes.writeUInt32LE(1, start)
  bytes.writeUInt32LE(6, start + 4)
  bytes.writeBigUInt64LE(8192n, start + 8)
  bytes.writeBigUInt64LE(40960n, start + 16)
  bytes.writeBigUInt64LE(4096n, start + 40)
  bytes.writeBigUInt64LE(16384n, start + 48)
  assert.equal(inspectNativeElf(bytes).loadAligned, true)
  assert.equal(inspectNativeElf(bytes).relroAligned, false)
})
test('refuses truncated, non-ELF and invalid header tables', () => {
  assert.throws(() => inspectNativeElf(Buffer.from('not ELF')))
  assert.throws(() => inspectNativeElf(elf().subarray(0, 100)))
  const invalid = elf()
  invalid.writeUInt16LE(65535, 56)
  assert.throws(() => inspectNativeElf(invalid))
})
