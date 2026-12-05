import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/estimates/route'
import { DELETE } from '@/app/api/estimates/[id]/route'
import { query } from '@/lib/db'

vi.mock('@/lib/auth', () => ({ getUserFromRequest: () => ({ userId: 'user-1' }) }))
vi.mock('@/lib/db', () => ({ query: vi.fn() }))

const site = 'https://claims.example'
const estimate = { claimInput: {}, result: { region: { courtName: 'test' } } }

function save(origin: string) {
  return POST(new NextRequest(site + '/api/estimates', {
    method: 'POST', headers: { origin }, body: JSON.stringify(estimate),
  }))
}

function remove(origin: string) {
  return DELETE(new NextRequest(site + '/api/estimates/item', {
    method: 'DELETE', headers: { origin },
  }), { params: Promise.resolve({ id: 'item' }) })
}

describe('estimate write origin policy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', site)
  })
  afterEach(() => vi.unstubAllEnvs())

  it.each([save, remove])('rejects an unapproved origin before accessing saved data', async (write) => {
    const res = await write('https://other.example')
    expect(res.status).toBe(403)
    expect(query).not.toHaveBeenCalled()
  })

  it('accepts an approved origin for save and delete', async () => {
    vi.mocked(query)
      .mockResolvedValueOnce({ command: 'INSERT', rowCount: 1, oid: 0, fields: [], rows: [{ id: 'item' }] })
      .mockResolvedValueOnce({ command: 'DELETE', rowCount: 1, oid: 0, fields: [], rows: [] })
    expect((await save(site)).status).toBe(200)
    expect((await remove(site)).status).toBe(200)
    expect(vi.mocked(query).mock.calls[1][1]).toEqual(['item', 'user-1'])
  })
})
