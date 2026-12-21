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
