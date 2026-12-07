import { useMemo, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useDismiss } from '../../../../app/useDismiss'
import { useAnchoredMenu } from '../../../../app/useAnchoredMenu'
import { CloseIcon, GenerateTokenModal, type GenerateTokenFormValues } from '../../../../app/generateTokenModal'


export const Route = createFileRoute('/admin/_admin/generate-token/')({
  component: MtgPage,
})

interface TokenLogEntry {
  id: string
  timestamp: string
  organization: string
  meterNumber: string
  tokenType: string
  reason: string
  generatedBy?: string
  details?: GenerateTokenFormValues & { generatedToken?: string }
}

const INITIAL_TOKEN_LOGS: TokenLogEntry[] = [
  {
    id: 'mtg-01',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-02',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-03',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-04',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-05',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-06',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-07',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-08',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-09',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
  {
    id: 'mtg-10',
    timestamp: '17-02-2026; 12:00',
    organization: 'Axxela',
    meterNumber: '62526003397',
    tokenType: 'Credit Token',
    reason: 'Wrong pa....',
  },
]

const PAGE_SIZE = 10
const TOTAL_DISPLAY_PAGES = 7

function formatReasonPreview(reason: string) {
  const trimmed = reason.trim()
  if (trimmed.length <= 12) return trimmed
  return `${trimmed.slice(0, 8)}....`
}

function MtgPage() {
  const [logs, setLogs] = useState<TokenLogEntry[]>(INITIAL_TOKEN_LOGS)
  const [search, setSearch] = useState('')
  const [tokenTypeFilter, setTokenTypeFilter] = useState<string>('')
  const [sortAsc, setSortAsc] = useState(true)
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [selectedLog, setSelectedLog] = useState<TokenLogEntry | null>(null)
  const [generateOpen, setGenerateOpen] = useState(false)

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = logs.filter((item) => {
      const matchesType = !tokenTypeFilter || item.tokenType === tokenTypeFilter
      if (!matchesType) return false
      if (!q) return true
      return (
        item.organization.toLowerCase().includes(q) ||
        item.meterNumber.toLowerCase().includes(q) ||
        item.tokenType.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.timestamp.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) =>
      sortAsc ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id),
    )
  }, [logs, search, tokenTypeFilter, sortAsc])

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filteredLogs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const allPageSelected =
    pageItems.length > 0 && pageItems.every((item) => selectedIds.includes(item.id))

  const toggleAllOnPage = () => {
    if (allPageSelected) {
      const pageSet = new Set(pageItems.map((item) => item.id))
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)))
    } else {
      setSelectedIds((prev) => [
        ...new Set([...prev, ...pageItems.map((item) => item.id)]),
      ])
    }
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

const handleGenerateSubmit = (
    values: GenerateTokenFormValues,
    generatedToken: string,
  ) => {
    const nextNumber = String(logs.length + 1).padStart(2, '0')
    const newEntry: TokenLogEntry = {
      id: `mtg-${nextNumber}`,
      timestamp: '17-02-2026; 12:00',
      organization: 'Axxela',
      meterNumber: values.meterNumbers,
      tokenType: values.tokenType,
      reason: formatReasonPreview(values.reason),
      details: { ...values, generatedToken },
    }
    setLogs((prev) => [...prev, newEntry])
  }

  const paginationNumbers: Array<number | 'ellipsis'> =
    totalPages <= 1
      ? [1]
      : ([1, 2, 3, 'ellipsis', 5, 6, TOTAL_DISPLAY_PAGES] as Array<
          number | 'ellipsis'
        >).filter(
          (entry): entry is number | 'ellipsis' =>
            entry === 'ellipsis' || entry <= totalPages,
        )

  return (
    <div className="dash">
      <header className="dash-toolbar dash-head-row">
        <div className="dash-head">
          <h1 className="dash-title">MTG</h1>
          <p className="dash-subtitle">Generate tokens for Meters</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setGenerateOpen(true)}
        >
          Generate Token <PlusCircleIcon />
        </button>
      </header>

      <div className="dash-tabs" role="tablist">
        <button
          type="button"
          className="dash-tab is-active"
          role="tab"
          aria-selected="true"
        >
          Token Logs
        </button>
      </div>

      <div className="dash-toolbar">
        <div className="dash-filters">
          <div className="table-search">
            <input
              type="search"
              placeholder="Search Meter..."
              aria-label="Search meters"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
            <SearchIcon />
          </div>

          <TokenTypeFilterDropdown
            value={tokenTypeFilter}
            onChange={(nextType) => {
              setTokenTypeFilter(nextType)
              setPage(1)
            }}
          />

          <button
            type="button"
            className="filter-btn"
            onClick={() => setSortAsc((prev) => !prev)}
          >
            Sort <SortIcon />
          </button>
        </div>
      </div>

      {pageItems.length === 0 ? (
        <div className="meter-empty">
          <p className="meter-empty-text">No token logs found.</p>
        </div>
      ) : (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="col-check">
                    <input
                      type="checkbox"
                      aria-label="Select all rows"
                      checked={allPageSelected}
                      onChange={toggleAllOnPage}
                    />
                  </th>
                  <th>S/N</th>
                  <th>Timestamp</th>
                  <th>Organization</th>
                  <th>Meter Number</th>
                  <th>Token Type</th>
                  <th>Reason</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item, index) => {
                  const serial = String(
                    (currentPage - 1) * PAGE_SIZE + index + 1,
                  ).padStart(2, '0')
                  return (
                    <tr key={item.id}>
                      <td className="col-check">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${serial}`}
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleRow(item.id)}
                        />
                      </td>
                      <td>{serial}</td>
                      <td>{item.timestamp}</td>
                      <td>{item.organization}</td>
                      <td>{item.meterNumber}</td>
                      <td>{item.tokenType}</td>
                      <td>{item.reason}</td>
                      <td className="col-actions">
                        <RowActions
                          isOpen={openMenuId === item.id}
                          onToggle={() =>
                            setOpenMenuId((prev) =>
                              prev === item.id ? null : item.id,
                            )
                          }
                          onClose={() => setOpenMenuId(null)}
                          onViewDetails={() => {
                            setOpenMenuId(null)
                            setSelectedLog(item)
                          }}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <nav className="pagination" aria-label="Token logs pagination">
            <button
              type="button"
              className="page-nav"
              disabled={currentPage <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              &lt; Previous
            </button>

            <div className="page-numbers">
              {paginationNumbers.map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span key={`ellipsis-${idx}`} className="page-gap">
                    ...
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    className={`page-num${currentPage === entry ? ' is-active' : ''}`}
                    aria-current={currentPage === entry ? 'page' : undefined}
                    onClick={() => setPage(entry)}
                  >
                    {entry}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              className="page-nav"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
            >
              Next &gt;
            </button>
          </nav>
        </>
      )}

      {selectedLog ? (
        <TokenDetailsModal
          log={selectedLog}
          onClose={() => setSelectedLog(null)}
        />
      ) : null}

      {generateOpen ? (
        <GenerateTokenModal
          onClose={() => setGenerateOpen(false)}
          onSubmit={handleGenerateSubmit}
        />
      ) : null}
    </div>
  )
}

function TokenTypeFilterDropdown({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, () => setOpen(false), open)
  const { anchorRef, menuStyle } = useAnchoredMenu(open)

  const select = (nextValue: string) => {
    onChange(nextValue)
    setOpen(false)
  }

  return (
    <div className="filter-dropdown" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="filter-btn"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        Filter <ChevronRightIcon />
      </button>
      {open ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <button
            type="button"
            className={`row-menu-item${value === '' ? ' is-active' : ''}`}
            role="menuitem"
            onClick={() => select('')}
          >
            All token types
          </button>
          <button
            type="button"
            className={`row-menu-item${value === 'Credit Token' ? ' is-active' : ''}`}
            role="menuitem"
            onClick={() => select('Credit Token')}
          >
            Credit Token
          </button>
        </div>
      ) : null}
    </div>
  )
}

function RowActions({
  isOpen,
  onToggle,
  onClose,
  onViewDetails,
}: {
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
  onViewDetails: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(ref, onClose, isOpen)
  const { anchorRef, menuStyle } = useAnchoredMenu(isOpen)

  return (
    <div className="row-actions" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="row-kebab"
        aria-label="Row actions"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <KebabIcon />
      </button>
      {isOpen ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={onViewDetails}
          >
            <DocumentIcon /> View Details
          </button>
        </div>
      ) : null}
    </div>
  )
}

function TokenDetailsModal({
  log,
  onClose,
}: {
  log: TokenLogEntry
  onClose: () => void
}) {
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, onClose)

  const meterNumber = log.details?.meterNumbers || log.meterNumber || '62526003397'
  const krn1 = log.details?.krn1 || 'STS6'
  const krn2 = log.details?.krn2 || '600849'
  const initialSgc = log.details?.initialSgc || '2'
  const newSgc = log.details?.newSgc || '600849'
  const initialTariffIndex = log.details?.initialTariffIndex || '2'
  const newTariffIndex = log.details?.newTariffIndex || '600849'
  const unit = log.details?.unit || '20'
  const generatedBy = log.generatedBy || 'Kane Admin'
  const reason = log.details?.reason || 'Wrong Parameters used'
  const timestamp = log.timestamp || '17-02-2026; 12:00'
  const tokenGenerated =
    log.details?.generatedToken || 'Credit token: 1234567890092873'

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-token-details-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="view-token-details-title" className="modal-title">
              View Token Details
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-grid">
            <div className="modal-field">
              <label>Meter Number</label>
              <div>{meterNumber}</div>
            </div>
            <div className="modal-field">
              <label>KRN1</label>
              <div>{krn1}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field">
              <label>KRN2</label>
              <div>{krn2}</div>
            </div>
            <div className="modal-field">
              <label>Initial SGC</label>
              <div>{initialSgc}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field">
              <label>New SGS</label>
              <div>{newSgc}</div>
            </div>
            <div className="modal-field">
              <label>Initial Tariff Index</label>
              <div>{initialTariffIndex}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field">
              <label>New Tariff Index</label>
              <div>{newTariffIndex}</div>
            </div>
            <div className="modal-field">
              <label>Unit</label>
              <div>{unit}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field">
              <label>Generated By</label>
              <div>{generatedBy}</div>
            </div>
            <div className="modal-field">
              <label>Reason</label>
              <div>{reason}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field">
              <label>Timestamp</label>
              <div>{timestamp}</div>
            </div>
          </div>

          <div className="modal-grid">
            <div className="modal-field modal-field-wide">
              <label>Token Generated</label>
              <div className="modal-input" style={{ minHeight: '96px' }}>
                {tokenGenerated}
              </div>
            </div>
          </div>

          <div className="modal-foot">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function PlusCircleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

function SortIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 5v14M8 5l-3 3M8 5l3 3" />
      <path d="M16 19V5M16 19l-3-3M16 19l3-3" />
    </svg>
  )
}

function KebabIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  )
}

function DocumentIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </svg>
  )
}