import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'

/** ELF64 little-endian program headers for the 64-bit Android QA ABIs. */
export function inspectNativeElf(input) {
  const bytes = Buffer.from(input)
  assert.ok(
    bytes.length >= 64 &&
      bytes.subarray(0, 6).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 2, 1])),
    'Expected ELF64 little-endian library',
  )
  const offset = Number(bytes.readBigUInt64LE(32))
  const size = bytes.readUInt16LE(54)
  const count = bytes.readUInt16LE(56)
  assert.ok(
    Number.isSafeInteger(offset) &&
      size >= 56 &&
      count > 0 &&
      count <= 128 &&
      offset + size * count <= bytes.length,
    'Invalid ELF program headers',
  )
  const headers = Array.from({ length: count }, (_, index) => {
    const start = offset + index * size
    return {
      type: bytes.readUInt32LE(start),
      flags: bytes.readUInt32LE(start + 4),
      offset: bytes.readBigUInt64LE(start + 8),
      address: bytes.readBigUInt64LE(start + 16),
      memory: bytes.readBigUInt64LE(start + 40),
      align: bytes.readBigUInt64LE(start + 48),
    }
  })
  const loads = headers.filter((header) => header.type === 1)
  assert.ok(loads.length, 'ELF library has no LOAD segments')
  const relro = headers.filter((header) => header.type === 0x6474e552)
  return {
    loadAlignments: loads.map((header) => header.align.toString()),
    loadAligned: loads.every(
      (header) =>
        header.align >= 16384n &&
        (header.address - header.offset) % 16384n === 0n,
    ),
    relroAligned: relro.every((header) => {
      const end = header.address + header.memory
      if (
        !loads.some(
          (load) =>
            load.address <= header.address &&
            header.address < load.address + load.memory,
        )
      )
        return false
      if (end % 16384n === 0n) return true
      // Linkers may pad RELRO beyond its LOAD's actual data. Reject writable
      // bytes following RELRO within the protected page, including other LOADs.
      const protectedEnd = ((end + 16383n) / 16384n) * 16384n
      return !loads.some(
        (load) =>
          load.flags & 2 &&
          load.address < protectedEnd &&
          load.address + load.memory > end,
      )
    }),
  }
}
