import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { ApiError } from './api/client'
import { notifySessionExpired, resumeSession } from './api/session'

// Who is signed in, kept on this device so a fresh page load can show the app
// and start its requests at once instead of waiting on the identity check.
// The check still runs in the background; a 401 from it or any other request
// signs the user out and this copy is deleted with the rest of the cache.

const PREFIX = 'momas.identity.'

function storage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/** Initial data for an identity query: the remembered copy, if any. */
export function rememberedIdentity<T>(name: string): T | undefined {
  const raw = storage()?.getItem(PREFIX + name)
  if (!raw) return undefined
  try {
    const identity = JSON.parse(raw) as T
    // The user had a session when this was saved, so a 401 now is an expiry.
    resumeSession()
    return identity
  } catch {
    storage()?.removeItem(PREFIX + name)
    return undefined
  }
}

type IdentitySource = {
  name: string
  queryKey: QueryKey
  /** The identity endpoint, so a failed check signs out the right area. */
  path: string
}

/** Keep the remembered copy in step with the cached identity query. */
export function syncRememberedIdentity(
  queryClient: QueryClient,
  identities: IdentitySource[],
) {
  const match = (key: QueryKey) =>
    identities.find((identity) => JSON.stringify(identity.queryKey) === JSON.stringify(key))

  return queryClient.getQueryCache().subscribe((event) => {
    const identity = match(event.query.queryKey)
    if (!identity) return
    const store = storage()
    const { state } = event.query

    if (event.type === 'removed') {
      store?.removeItem(PREFIX + identity.name)
      return
    }
    if (event.type !== 'updated') return

    if (state.status === 'success' && state.dataUpdatedAt > 0) {
      // Only a fresh answer from the server is saved, never the seeded copy.
      store?.setItem(PREFIX + identity.name, JSON.stringify(state.data))
      // The backend keeps one session per browser: signing in as one role
      // ends the other, so its remembered copy is stale now.
      for (const other of identities) {
        if (other !== identity) store?.removeItem(PREFIX + other.name)
      }
      return
    }

    if (state.status === 'error') {
      store?.removeItem(PREFIX + identity.name)
      // The page is showing a remembered sign-in the server just refused to
      // confirm. Send the user to sign in rather than leave a broken page.
      // Network failures are left alone so going offline doesn't sign out.
      const neverConfirmed = state.dataUpdatedAt === 0
      if (neverConfirmed && state.data !== undefined && state.error instanceof ApiError) {
        notifySessionExpired(identity.path)
      }
    }
  })
}
