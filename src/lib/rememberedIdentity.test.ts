import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = ['admin-auth', 'current']
const STORED = 'momas.identity.admin'
const CUSTOMER_KEY = ['profile', 'current']

let store: Map<string, string>

beforeEach(() => {
  store = new Map()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  })
})

afterEach(() => vi.unstubAllGlobals())

async function load() {
  vi.resetModules()
  const session = await import('./api/session')
  const remembered = await import('./rememberedIdentity')
  // Same module copy as the code under test, so instanceof checks hold.
  const { ApiError } = await import('./api/client')
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  remembered.syncRememberedIdentity(queryClient, [
    { name: 'admin', queryKey: KEY, path: '/admin/auth/me' },
    { name: 'customer', queryKey: CUSTOMER_KEY, path: '/profile' },
  ])
  return { ...session, ...remembered, ApiError, queryClient }
}

describe('remembered sign-in', () => {
  it('saves the identity once the server confirms it', async () => {
    const { queryClient } = await load()

    await queryClient.fetchQuery({ queryKey: KEY, queryFn: async () => ({ id: 'a1' }) })

    expect(JSON.parse(store.get(STORED) ?? 'null')).toEqual({ id: 'a1' })
  })

  it('forgets it on sign-out', async () => {
    const { queryClient } = await load()
    await queryClient.fetchQuery({ queryKey: KEY, queryFn: async () => ({ id: 'a1' }) })

    queryClient.clear()

    expect(store.has(STORED)).toBe(false)
  })

  it('forgets it when the check fails', async () => {
    store.set(STORED, JSON.stringify({ id: 'a1' }))
    const { queryClient, rememberedIdentity } = await load()

    await queryClient
      .fetchQuery({
        queryKey: KEY,
        queryFn: async () => { throw new Error('401') },
        initialData: () => rememberedIdentity('admin'),
        initialDataUpdatedAt: 0,
        staleTime: 0,
      })
      .catch(() => {})

    expect(store.has(STORED)).toBe(false)
  })

  it('treats a 401 after a remembered sign-in as an expired session', async () => {
    store.set(STORED, JSON.stringify({ id: 'a1' }))
    const { rememberedIdentity, setSessionExpiredHandler, notifySessionExpired } = await load()
    const expired = vi.fn()
    setSessionExpiredHandler(expired)

    expect(rememberedIdentity('admin')).toEqual({ id: 'a1' })
    notifySessionExpired('/admin/apis')

    expect(expired).toHaveBeenCalledWith('admin')
  })

  it('ignores a corrupted copy', async () => {
    store.set(STORED, '{not json')
    const { rememberedIdentity } = await load()

    expect(rememberedIdentity('admin')).toBeUndefined()
    expect(store.has(STORED)).toBe(false)
  })

  it('forgets the admin sign-in when a customer signs in on the same browser', async () => {
    store.set(STORED, JSON.stringify({ id: 'a1' }))
    const { queryClient } = await load()

    await queryClient.fetchQuery({ queryKey: CUSTOMER_KEY, queryFn: async () => ({ id: 'c1' }) })

    expect(store.has(STORED)).toBe(false)
    expect(store.has('momas.identity.customer')).toBe(true)
  })

  it('sends the user to sign in when the server refuses a remembered sign-in', async () => {
    store.set(STORED, JSON.stringify({ id: 'a1' }))
    const { queryClient, rememberedIdentity, setSessionExpiredHandler, ApiError } = await load()
    const expired = vi.fn()
    setSessionExpiredHandler(expired)

    await queryClient
      .fetchQuery({
        queryKey: KEY,
        queryFn: async () => { throw new ApiError('Server error', 500) },
        initialData: () => rememberedIdentity('admin'),
        initialDataUpdatedAt: 0,
        staleTime: 0,
      })
      .catch(() => {})

    expect(expired).toHaveBeenCalledWith('admin')
  })

  it('stays signed in when the check fails because the network is down', async () => {
    store.set(STORED, JSON.stringify({ id: 'a1' }))
    const { queryClient, rememberedIdentity, setSessionExpiredHandler } = await load()
    const expired = vi.fn()
    setSessionExpiredHandler(expired)

    await queryClient
      .fetchQuery({
        queryKey: KEY,
        queryFn: async () => { throw new TypeError('Failed to fetch') },
        initialData: () => rememberedIdentity('admin'),
        initialDataUpdatedAt: 0,
        staleTime: 0,
      })
      .catch(() => {})

    expect(expired).not.toHaveBeenCalled()
  })
})
