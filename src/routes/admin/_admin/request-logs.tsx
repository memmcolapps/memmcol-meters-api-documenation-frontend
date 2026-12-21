import { useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AsyncState } from '../../../app/AsyncState'
import { DateRangePicker, type DateRange } from '../../../app/DateRangePicker'
import { useAnchoredMenu } from '../../../app/useAnchoredMenu'
import { useDebouncedSearch } from '../../../app/useDebouncedValue'
import { useDismiss } from '../../../app/useDismiss'
import { formatDateTime, formatText, toList } from '../../../lib/format'
import { useAdminApis, adminApisQueryOptions } from '../../../features/admin-apis/adminApiQueries'
import {
  useAdminRequestLogs,
  type AdminRequestLog,
  type AdminRequestLogOutcome,
  type AdminRequestLogSortOrder,
  adminRequestLogsQueryOptions,
} from '../../../features/admin-request-logs/adminRequestLogQueries'
import { queryClient } from '../../../lib/queryClient'

export const Route = createFileRoute('/admin/_admin/request-logs')({
  // Warm this page's first query on hover or click; never waits for it.
  loader: () => {
    void queryClient.prefetchQuery(adminRequestLogsQueryOptions({ sortOrder: 'desc', page: 1, limit: PAGE_SIZE }))
    void queryClient.prefetchQuery(adminApisQueryOptions({ page: 1, limit: 100 }))
  },
  component: RequestLogsPage,
})

const PAGE_SIZE = 20

const OUTCOME_OPTIONS: { value: AdminRequestLogOutcome | ''; label: string }[] = [
  { value: '', label: 'All responses' },
  { value: 'SUCCESS', label: 'Successful' },
  { value: 'CLIENT_ERROR', label: 'Client errors (4xx)' },
  { value: 'SERVER_ERROR', label: 'Server errors (5xx)' },
]

const EMPTY_RANGE: DateRange = { from: null, to: null }

function RequestLogsPage() {
  const [search, setSearch] = useState('')
  const [range, setRange] = useState<DateRange>(EMPTY_RANGE)
  const [outcome, setOutcome] = useState<AdminRequestLogOutcome | ''>('')
  const [apiId, setApiId] = useState('')
  const [sortOrder, setSortOrder] =
    useState<AdminRequestLogSortOrder>('desc')
  const [page, setPage] = useState(1)

  // One request after typing stops, instead of one per key.
  const activeSearch = useDebouncedSearch(search)
  // A 3-digit entry such as 404 filters by status code. Anything else is
  // searched by the backend across all pages: organization, meter number,
  // request ID and response message (not API name or token).
  const searchCode = /^\d{3}$/.test(activeSearch)
    ? Number(activeSearch)
    : undefined

  const requestLogsQuery = useAdminRequestLogs({
    search: searchCode === undefined ? activeSearch || undefined : undefined,
    code: searchCode,
    // Send whole days: the start of the first day to the end of the last.
    from: range.from ? startOfDay(range.from).toISOString() : undefined,
    to: range.to ? endOfDay(range.to).toISOString() : undefined,
    outcome: outcome || undefined,
    apiId: apiId || undefined,
    sortOrder,
    page,
    limit: PAGE_SIZE,
  })
  const logs = toList<AdminRequestLog>(requestLogsQuery.data?.items)
  const pagination = requestLogsQuery.data?.pagination
  const currentPage = pagination?.page ?? page
  const totalPages = Math.max(1, pagination?.totalPages ?? 1)
  const hasFilters = Boolean(search.trim() || range.from || outcome || apiId)

  // Every API service, for the filter. The backend can't search by API name,
  // so this filter is how admins find one service's logs across all pages.
  const apisQuery = useAdminApis({ page: 1, limit: 100 })
  const apiOptions = toList<{ id: string; name?: string | null }>(apisQuery.data?.items)
    .filter((api) => api.name)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))

  const clearFilters = () => {
    setSearch('')
    setRange(EMPTY_RANGE)
    setOutcome('')
    setApiId('')
    setPage(1)
  }

  return (
    <div className="dash">
      <header className="dash-head">
        <h1 className="dash-title">Request Logs</h1>
        <p className="dash-subtitle">
          Monitor API request activity across all organizations.
        </p>
      </header>

      <div className="dash-tabs" role="tablist">
        <button type="button" className="dash-tab is-active" role="tab" aria-selected="true">
          Logs
        </button>
      </div>

      <div className="dash-toolbar">
        <div className="dash-filters">
          <div className="table-search">
            <input
              type="search"
              placeholder="Search org, meter, request ID or code..."
              aria-label="Search request logs by organization, meter number, request ID, response or status code"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
            <SearchIcon />
          </div>
          <OutcomeFilterDropdown
            value={outcome}
            onChange={(next) => {
              setOutcome(next)
              setPage(1)
            }}
          />
          <select
            className="filter-btn filter-select-api"
            aria-label="Filter by API service"
            value={apiId}
            onChange={(event) => {
              setApiId(event.target.value)
              setPage(1)
            }}
          >
            <option value="">All API services</option>
            {apiOptions.map((api) => (
              <option key={api.id} value={api.id}>
                {api.name}
              </option>
            ))}
          </select>
          <select
            className="filter-btn"
            aria-label="Sort order"
            value={sortOrder}
            onChange={(event) => {
              setSortOrder(event.target.value as AdminRequestLogSortOrder)
              setPage(1)
            }}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
          <DateRangePicker
            placeholder="Date Range"
            value={range}
            onChange={(next) => {
              setRange(next)
              setPage(1)
            }}
          />
        </div>
      </div>

      <AsyncState
        isPending={requestLogsQuery.isPending}
        error={requestLogsQuery.error}
        onRetry={() => void requestLogsQuery.refetch()}
      >
        <div className="table-scroll" aria-busy={requestLogsQuery.isFetching}>
          <table className="data-table">
            <thead>
              <tr>
                <th className="col-check">
                  <input type="checkbox" aria-label="Select all rows" />
                </th>
                <th>S/N</th>
                <th>Organization</th>
                <th>Request Time</th>
                <th>API Service</th>
                <th>Meter No</th>
                <th>Token Generated</th>
                <th>Code</th>
                <th>Response</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="table-empty">
                    <p className="table-empty-text">
                      {hasFilters
                        ? 'No logs match your search or filters.'
                        : 'No requests have been logged yet.'}
                    </p>
                    {hasFilters ? (
                      <button type="button" className="filter-btn" onClick={clearFilters}>
                        Clear filters
                      </button>
                    ) : null}
                  </td>
                </tr>
              ) : null}
              {logs.map((log, index) => (
                <tr key={log.id}>
                  <td className="col-check">
                    <input type="checkbox" aria-label={`Select log ${index + 1}`} />
                  </td>
                  <td>
                    {String(
                      (currentPage - 1) * PAGE_SIZE + index + 1,
                    ).padStart(2, '0')}
                  </td>
                  <td>{formatText(log.organisation?.name)}</td>
                  <td>{formatDateTime(log.requestTime)}</td>
                  <td>{formatText(log.api?.name)}</td>
                  <td>{formatText(log.meterNo)}</td>
                  <td>{formatText(log.tokenGenerated)}</td>
                  <td>
                    <span
                      className={`code-badge${log.code !== null &&
                        log.code !== undefined &&
                        log.code >= 400
                        ? ' is-error'
                        : ' is-ok'}`}
                    >
                      {log.code ?? '—'}
                    </span>
                  </td>
                  <td>{formatText(log.response)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <nav className="pagination" aria-label="Pagination">
          <button
            type="button"
            className="page-nav"
            disabled={currentPage <= 1 || requestLogsQuery.isFetching}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeftIcon /> Previous
          </button>
          <div className="page-numbers">
            <span className="page-gap">
              Page {currentPage} of {totalPages}
            </span>
          </div>
          <button
            type="button"
            className="page-nav"
            disabled={currentPage >= totalPages || requestLogsQuery.isFetching}
            onClick={() => setPage((current) => current + 1)}
          >
            Next <ChevronRightIcon />
          </button>
        </nav>
      </AsyncState>
    </div>
  )
}

function OutcomeFilterDropdown({
  value,
  onChange,
}: {
  value: AdminRequestLogOutcome | ''
  onChange: (value: AdminRequestLogOutcome | '') => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, () => setOpen(false), open)
  const { anchorRef, menuStyle } = useAnchoredMenu(open, 200)
  const active = OUTCOME_OPTIONS.find((option) => option.value === value)

  return (
    <div className="filter-dropdown" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="filter-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {value && active ? active.label : 'Filter'} <ChevronRightIcon />
      </button>
      {open ? (
        <div className="row-menu" style={menuStyle} role="menu">
          {OUTCOME_OPTIONS.map((option) => (
            <button
              key={option.value || 'all'}
              type="button"
              className={`row-menu-item${value === option.value ? ' is-active' : ''}`}
              role="menuitemradio"
              aria-checked={value === option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
const endOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function ChevronLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}
