import type { ReactNode } from 'react'
import { getApiErrorMessage } from '../lib/api/client'

const SKELETON_ROWS = ['100%', '100%', '100%', '100%', '100%', '100%', '72%']

export function AsyncState({
  isPending,
  error,
  onRetry,
  children,
}: {
  isPending: boolean
  error: unknown
  onRetry?: () => void
  children: ReactNode
}) {
  if (isPending) {
    // Rows shaped like the content keep the layout steady while data loads,
    // so nothing jumps when it arrives.
    return (
      <div className="async-skeleton" role="status" aria-live="polite">
        <span className="sr-only">Loading…</span>
        {SKELETON_ROWS.map((width, index) => (
          <span
            key={index}
            className="skeleton-row"
            style={{ width }}
            aria-hidden="true"
          />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="async-state is-error" role="alert">
        <p>{getApiErrorMessage(error)}</p>
        {onRetry ? (
          <button type="button" className="btn-neutral" onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    )
  }

  return children
}

export function MutationError({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p className="mutation-error" role="alert">
      {getApiErrorMessage(error)}
    </p>
  )
}
