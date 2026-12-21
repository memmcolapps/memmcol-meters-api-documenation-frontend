export type SortOrder = 'asc' | 'desc'

/** What the column holds decides how its order reads. */
export type SortKind = 'date' | 'text' | 'number'

// Each kind lists its usual order first.
export const SORT_OPTIONS: Record<SortKind, Array<{ value: SortOrder; label: string }>> = {
  date: [
    { value: 'desc', label: 'Newest first' },
    { value: 'asc', label: 'Oldest first' },
  ],
  text: [
    { value: 'asc', label: 'A to Z' },
    { value: 'desc', label: 'Z to A' },
  ],
  number: [
    { value: 'desc', label: 'Highest first' },
    { value: 'asc', label: 'Lowest first' },
  ],
}

/** Sort kind for a field name, so a "sort by" picker and its order agree. */
export function sortKindFor(field: string): SortKind {
  if (/At$|date/i.test(field)) return 'date'
  if (/name/i.test(field)) return 'text'
  return 'number'
}

/** The usual order for a kind: newest, A to Z, or highest first. */
export function defaultSortOrder(kind: SortKind): SortOrder {
  return SORT_OPTIONS[kind][0].value
}
