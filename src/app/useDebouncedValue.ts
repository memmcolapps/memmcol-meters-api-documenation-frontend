import { useEffect, useState } from 'react'

/**
 * Returns `value` once it has stopped changing for `delayMs`. Use it so a
 * search box sends one request after the user stops typing, not one per key.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}

/**
 * The search term to send to the API: trimmed and debounced, except that an
 * emptied box applies at once so clearing a search never waits or sends an
 * extra request.
 */
export function useDebouncedSearch(value: string, delayMs = 300) {
  const trimmed = value.trim()
  const debounced = useDebouncedValue(trimmed, delayMs)
  return trimmed ? debounced : ''
}
