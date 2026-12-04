import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  passwordHash,
  passwordMatches,
  signDatabaseToken,
  assertAccountBinding,
} from '../security.mjs'

test('data requests bind an explicit account to the current session, preserving headerless clients', () => {
  assert.doesNotThrow(() => assertAccountBinding(undefined, null))
  assert.doesNotThrow(() => assertAccountBinding(undefined, { id: 'B' }))
  assert.doesNotThrow(() => assertAccountBinding('B', { id: 'B' }))
  assert.throws(() => assertAccountBinding('A', { id: 'B' }), { status: 403 })
  assert.throws(() => assertAccountBinding('A', null), { status: 401 })
  assert.throws(() => assertAccountBinding(['B', 'A'], { id: 'B' }), {
    status: 403,
  })
  assert.throws(() => assertAccountBinding('', { id: 'B' }), { status: 403 })
})

test('passwords use salted scrypt hashes and reject incorrect passwords', async () => {
  const first = await passwordHash('correct horse battery staple')
  const second = await passwordHash('correct horse battery staple')
  assert.notEqual(first, second)
  assert.equal(
    await passwordMatches('correct horse battery staple', first),
    true,
  )
  assert.equal(await passwordMatches('wrong password', first), false)
})
test('database credentials contain a short expiration and an authenticated subject', () => {
  const token = signDatabaseToken(
    { role: 'lvm_user', sub: 'test-user' },
    'a'.repeat(64),
  )
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'))
  assert.equal(claims.sub, 'test-user')
  assert.ok(claims.exp > Date.now() / 1000)
  assert.ok(claims.exp < Date.now() / 1000 + 61)
})
