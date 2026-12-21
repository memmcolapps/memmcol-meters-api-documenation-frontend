import { SORT_OPTIONS, type SortKind, type SortOrder } from '../lib/sort'

/** One sort control for every list, with wording that matches the column. */
export function SortOrderSelect({
  value,
  onChange,
  kind = 'date',
  label,
}: {
  value: SortOrder
  onChange: (order: SortOrder) => void
  kind?: SortKind
  /** Screen-reader name, e.g. "Sort organizations". */
  label: string
}) {
  return (
    <select
      className="filter-btn"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as SortOrder)}
    >
      {SORT_OPTIONS[kind].map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}
