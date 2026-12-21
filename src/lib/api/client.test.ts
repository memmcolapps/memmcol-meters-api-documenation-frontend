import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The session module keeps state between calls, so each test loads a fresh copy.
async function load() {
  vi.resetModules()
  const session = await import('./session')
  const client = await import('./client')
  const expired = vi.fn()
  session.setSessionExpiredHandler(expired)
  return { ...session, ...client, expired }
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=token-1' })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function sentHeaders(call = 0) {
  return fetchMock.mock.calls[call][1].headers as Headers
}

describe('apiRequest: CSRF and cookies', () => {
  it('sends the CSRF token on writes', async () => {
    const { apiRequest } = await load()
    fetchMock.mockResolvedValue(jsonResponse(200, {}))

    await apiRequest('/meters', { method: 'POST', json: { a: 1 } })

    expect(sentHeaders().get('X-XSRF-TOKEN')).toBe('token-1')
    expect(fetchMock.mock.calls[0][1].credentials).toBe('include')
  })

  it('does not send the CSRF token on reads', async () => {
    const { apiRequest } = await load()
    fetchMock.mockResolvedValue(jsonResponse(200, {}))

    await apiRequest('/meters')

    expect(sentHeaders().has('X-XSRF-TOKEN')).toBe(false)
  })

  it('sends no cookies or CSRF token to public endpoints', async () => {
    const { apiRequest } = await load()
    fetchMock.mockResolvedValue(jsonResponse(200, {}))

    await apiRequest('/public/apis', { method: 'POST', auth: 'none' })

    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit')
    expect(sentHeaders().has('X-XSRF-TOKEN')).toBe(false)
  })

  it('retries once with a refreshed CSRF token after a CSRF rejection', async () => {
    const { apiRequest } = await load()
    fetchMock
      .mockImplementationOnce(async () => {
        // The server rotates the cookie when it rejects the stale token.
        vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=token-2' })
        return jsonResponse(403, {
          error: { code: 'ACCESS_DENIED', message: 'Invalid CSRF token' },
        })
      })
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }))

    await expect(apiRequest('/meters', { method: 'DELETE' })).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(sentHeaders(1).get('X-XSRF-TOKEN')).toBe('token-2')
  })

  it('does not retry a plain permission error', async () => {
    const { apiRequest, ApiError } = await load()
    fetchMock.mockResolvedValue(
      jsonResponse(403, { error: { code: 'ACCESS_DENIED', message: 'Not allowed' } }),
    )

    await expect(apiRequest('/meters', { method: 'DELETE' })).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('session expiry', () => {
  it('signs out when a signed-in user gets a 401', async () => {
    const { apiRequest, expired } = await load()
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Unauthorized' }))

    await apiRequest('/admin/apis')
    await expect(apiRequest('/admin/apis')).rejects.toMatchObject({ status: 401 })

    expect(expired).toHaveBeenCalledWith('admin')
  })

  it('uses the customer login page for customer endpoints', async () => {
    const { apiRequest, expired } = await load()
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(jsonResponse(401, {}))

    await apiRequest('/profile')
    await apiRequest('/meters').catch(() => {})

    expect(expired).toHaveBeenCalledWith('app')
  })

  it('ignores a 401 when there was no session to lose', async () => {
    const { apiRequest, expired } = await load()
    fetchMock.mockResolvedValue(jsonResponse(401, {}))

    await apiRequest('/admin/auth/me').catch(() => {})

    expect(expired).not.toHaveBeenCalled()
  })

  it('treats a wrong password as a form error, not an expiry', async () => {
    const { apiRequest, expired } = await load()
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Invalid credentials' }))

    await apiRequest('/profile')
    await expect(apiRequest('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      message: 'Invalid credentials',
    })

    expect(expired).not.toHaveBeenCalled()
  })

  it('signs out only once when several requests fail together', async () => {
    const { apiRequest, expired } = await load()
    let release!: () => void
    expired.mockImplementation(() => new Promise<void>((r) => { release = r }))
    fetchMock.mockResolvedValueOnce(jsonResponse(200, {}))
    await apiRequest('/profile')

    fetchMock.mockResolvedValue(jsonResponse(401, {}))
    await Promise.all([
      apiRequest('/meters').catch(() => {}),
      apiRequest('/usage/summary').catch(() => {}),
    ])
    release()

    expect(expired).toHaveBeenCalledTimes(1)
  })
})

describe('error messages', () => {
  it('reads nested API error messages', async () => {
    const { getErrorMessage } = await load()
    expect(getErrorMessage({ error: { message: 'Plan is inactive' } }, 'Bad Request')).toBe(
      'Plan is inactive',
    )
    expect(getErrorMessage(null, '')).toBe('The request could not be completed.')
  })
})
