import { afterEach, expect, it, vi } from 'vitest'
import {
  ArrangementError,
  listArrangements,
  searchArrangementSongs,
} from './arrangementRepository'
const scope = { userId: 'account', churchId: 'church', annexId: 'annex' }
afterEach(() => vi.unstubAllGlobals())
it('sends explicit account/scope without caching private data', async () => {
  const fetcher = vi.fn(async () => new Response('[]'))
  vi.stubGlobal('fetch', fetcher)
  await listArrangements(scope)
  expect(fetcher).toHaveBeenCalledWith(
    '/api/data/rpc/list_song_arrangements',
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'X-LVM-Account': 'account',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_church_id: 'church', p_annex_id: 'annex' }),
    }),
  )
})
it('does not query the entire catalog for a short search', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  expect(await searchArrangementSongs(scope, '*%a')).toEqual([])
  expect(fetcher).not.toHaveBeenCalled()
})
it.each([401, 403, 409, 500])(
  'preserves status %i for explicit UI handling',
  async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status })),
    )
    try {
      await listArrangements(scope)
      expect.fail('Expected rejection')
    } catch (error) {
      expect(error).toBeInstanceOf(ArrangementError)
      expect((error as ArrangementError).status).toBe(status)
    }
  },
)
