import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { resumeSession } from './api/session'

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

/** Keep the remembered copy in step with the cached identity query. */
export function syncRememberedIdentity(
  queryClient: QueryClient,
  identities: Array<{ name: string; queryKey: QueryKey }>,
) {
  const match = (key: QueryKey) =>
    identities.find((identity) => JSON.stringify(identity.queryKey) === JSON.stringify(key))

  return queryClient.getQueryCache().subscribe((event) => {
    const identity = match(event.query.queryKey)
    if (!identity) return
    const store = storage()
    if (!store) return
    if (event.type === 'removed') {
      store.removeItem(PREFIX + identity.name)
    } else if (event.type === 'updated' && event.query.state.status === 'success') {
      // Only a fresh answer from the server is saved; the seeded copy isn't.
      if (event.query.state.dataUpdatedAt > 0) {
        store.setItem(PREFIX + identity.name, JSON.stringify(event.query.state.data))
      }
    } else if (event.type === 'updated' && event.query.state.status === 'error') {
      store.removeItem(PREFIX + identity.name)
    }
  })
}
