import { useState } from 'react'
import { useDebouncedSearch } from '../../../../../app/useDebouncedValue'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AsyncState } from '../../../../../app/AsyncState'
import {
  LogPaymentFormModal,
  type LogPaymentFormField,
} from '../../../../../app/LogPaymentFormModal'
import { useToast } from '../../../../../app/toastContext'
import {
  getBillingPurchaseError,
  useAdminBillingPurchases,
  useLogManualBillingPurchase,
  type BillingPurchaseStatus,
  type LogManualBillingPurchaseInput,
  adminBillingPurchasesQueryOptions,
} from '../../../../../features/billing/billingPurchaseQueries'
import { queryClient } from '../../../../../lib/queryClient'

export const Route = createFileRoute('/admin/_admin/settings/plans/purchases')({
  // Warm this page's first query on hover or click; never waits for it.
  loader: () => {
    void queryClient.prefetchQuery(adminBillingPurchasesQueryOptions({ page: 1, limit: 20 }))
  },
  component: BillingPurchasesPage,
})

function BillingPurchasesPage() {
  const [organisationId, setOrganisationId] = useState('')
  const [status, setStatus] = useState<BillingPurchaseStatus | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [showModal, setShowModal] = useState(false)
  const [formFieldErrors, setFormFieldErrors] = useState<
    Partial<Record<LogPaymentFormField, string>>
  >({})
  const logPayment = useLogManualBillingPurchase()
  const { showToast } = useToast()
  const deferredOrganisationId = useDebouncedSearch(organisationId)
  const purchasesQuery = useAdminBillingPurchases({
    organisationId: deferredOrganisationId || undefined,
    status: status || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 20,
  })
  const purchases = purchasesQuery.data?.items ?? []
  const pagination = purchasesQuery.data?.pagination
  const isEmpty = !purchasesQuery.isPending && purchases.length === 0
  const hasFilters = Boolean(organisationId || status || from || to)

  const resetFilters = () => {
    setOrganisationId('')
    setStatus('')
    setFrom('')
    setTo('')
    setPage(1)
  }

  const submitLogPayment = async (values: LogManualBillingPurchaseInput) => {
    setFormFieldErrors({})
    try {
      const purchase = await logPayment.mutateAsync(values)
      setShowModal(false)
      showToast({
        title: 'Payment logged',
        message: `${purchase.credit.toLocaleString()} credits were added to ${purchase.org} (${purchase.plan}).`,
        variant: 'success',
      })
    } catch (error) {
      const apiError = getBillingPurchaseError(error)
      const fields = apiError.fields as Partial<Record<LogPaymentFormField, string>>
      setFormFieldErrors(fields)
      showToast({
        title: apiError.message,
        message: [
          [...new Set(Object.values(fields))].join(' '),
          apiError.requestId ? `Request ID: ${apiError.requestId}` : '',
        ].filter(Boolean).join(' · ') || undefined,
        variant: 'error',
      })
    }
  }

  return (
    <div className="dash">
      <header className="dash-toolbar dash-head-row">
        <div className="dash-head">
          <h1 className="dash-title">Billing Purchases</h1>
          <p className="dash-subtitle">
            View purchases made by every organization.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            logPayment.reset()
            setFormFieldErrors({})
            setShowModal(true)
          }}
        >
          Log Payment <PlusIcon />
        </button>
      </header>

      <div className="dash-tabs" role="tablist">
        <Link
          to="/admin/settings/plans"
          className="dash-tab"
          role="tab"
          aria-selected="false"
        >
          Subscription Plans
        </Link>
        <span className="dash-tab is-active" role="tab" aria-selected="true">
          Purchases
        </span>
      </div>

      <div className="dash-toolbar">
        <div className="dash-filters">
          <input
            type="search"
            className="filter-btn"
            placeholder="Organisation ID"
            aria-label="Filter purchases by organisation ID"
            value={organisationId}
            onChange={(event) => {
              setOrganisationId(event.target.value)
              setPage(1)
            }}
          />
          <select
            className="filter-btn"
            aria-label="Filter purchases by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as BillingPurchaseStatus | '')
              setPage(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
          </select>
          <label className="purchase-date-filter">
            <span>From</span>
            <input
              type="date"
              className="filter-btn"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value)
                setPage(1)
              }}
            />
          </label>
          <label className="purchase-date-filter">
            <span>To</span>
            <input
              type="date"
              className="filter-btn"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value)
                setPage(1)
              }}
            />
          </label>
          {hasFilters ? (
            <button type="button" className="btn-neutral" onClick={resetFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      <AsyncState
        isPending={purchasesQuery.isPending}
        error={purchasesQuery.error}
        onRetry={() => void purchasesQuery.refetch()}
      >
        {isEmpty ? (
          <div className="meter-empty">
            <p className="meter-empty-text">
              {hasFilters
                ? 'No purchases match the selected filters.'
                : 'No billing purchases found.'}
            </p>
            {hasFilters ? (
              <button type="button" className="btn-primary" onClick={resetFilters}>
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="table-scroll" aria-busy={purchasesQuery.isFetching}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>S/N</th>
                    <th>Organization</th>
                    <th>Plan</th>
                    <th>Credits</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Payment Reference</th>
                    <th>Purchased At</th>
                    <th>Paid At</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((purchase, index) => (
                    <tr key={purchase.id}>
                      <td>
                        {String(
                          ((pagination?.page ?? page) - 1) *
                            (pagination?.limit ?? 20) +
                            index +
                            1,
                        ).padStart(2, '0')}
                      </td>
                      <td>
                        <span title={purchase.organisation.id}>
                          {purchase.organisation.name}
                        </span>
                      </td>
                      <td>{purchase.plan.name}</td>
                      <td>{purchase.credits.toLocaleString()}</td>
                      <td>₦{purchase.amount.toLocaleString()}</td>
                      <td>
                        <span
                          className={`code-badge${
                            purchase.status === 'PAID' ? ' is-ok' : ' is-warn'
                          }`}
                        >
                          {formatStatus(purchase.status)}
                        </span>
                      </td>
                      <td>{purchase.paymentReference}</td>
                      <td>{formatDateTime(purchase.createdAt)}</td>
                      <td>
                        {purchase.paidAt ? formatDateTime(purchase.paidAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="pagination" aria-label="Billing purchase pagination">
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) <= 1 || purchasesQuery.isFetching
                }
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <span className="page-gap">
                Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
                {' · '}{pagination?.total ?? purchases.length} total
              </span>
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) >= (pagination?.totalPages ?? 1) ||
                  purchasesQuery.isFetching
                }
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          </>
        )}
      </AsyncState>

      {showModal ? (
        <LogPaymentFormModal
          isSubmitting={logPayment.isPending}
          fieldErrors={formFieldErrors}
          onFieldChange={(field) => {
            setFormFieldErrors((current) => {
              if (!current[field]) return current
              const next = { ...current }
              delete next[field]
              return next
            })
          }}
          onClose={() => {
            if (!logPayment.isPending) setShowModal(false)
          }}
          onSubmit={(values) => void submitLogPayment(values)}
        />
      ) : null}
    </div>
  )
}

function formatStatus(status: BillingPurchaseStatus) {
  return status.charAt(0) + status.slice(1).toLowerCase()
}

function formatDateTime(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}
