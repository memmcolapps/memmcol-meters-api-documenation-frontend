import { useRef, useState } from 'react'
import { useDebouncedSearch } from '../../../app/useDebouncedValue'
import { createFileRoute } from '@tanstack/react-router'
import { AsyncState } from '../../../app/AsyncState'
import { ConfirmModal } from '../../../app/ConfirmModal'
import { useAnchoredMenu } from '../../../app/useAnchoredMenu'
import { useDismiss } from '../../../app/useDismiss'
import { useToast } from '../../../app/toastContext'
import {
  formatDateTime,
  formatName,
  formatNumber,
  formatStatusLabel,
  formatText,
  toList,
} from '../../../lib/format'
import {
  getAdminOrganisationStatusError,
  getAdjustOrganisationCreditsError,
  getCreateAdminOrganisationError,
  useAdjustOrganisationCredits,
  useAdminOrganisationMeters,
  useAdminOrganisations,
  useChangeAdminOrganisationStatus,
  useCreateAdminOrganisation,
  type AdminOrganisation,
  type AdminOrganisationMeter,
  type AdminOrganisationSortBy,
  type AdminOrganisationSortOrder,
  type AdminOrganisationStatus,
  adminOrganisationsQueryOptions,
  adminOrganisationMetersQueryOptions,
} from '../../../features/admin-organisations/adminOrganisationQueries'
import {
  getDeductOrganisationCreditsError,
  useDeductOrganisationCredits,
} from '../../../features/admin-credit-deductions/adminCreditDeductionQueries'
import { queryClient } from '../../../lib/queryClient'
import { SortOrderSelect } from '../../../app/SortOrderSelect'
import { defaultSortOrder, sortKindFor } from '../../../lib/sort'
import { BackIcon, CloseIcon, KebabIcon } from '../../../app/icons'
import { clickableRow } from '../../../app/clickableRow'
import { ModalBackButton } from '../../../app/ModalBackButton'

export const Route = createFileRoute('/admin/_admin/organization-management')({
  // Warm this page's first query on hover or click; never waits for it.
  loader: () => {
    void queryClient.prefetchQuery(adminOrganisationsQueryOptions({ page: 1, limit: PAGE_SIZE, sortBy: 'createdAt', sortOrder: 'desc' }))
  },
  component: OrganizationManagementPage,
})

const PAGE_SIZE = 20
const ORG_METER_PAGE_SIZE = 10

function OrganizationManagementPage() {
  const { showToast } = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<AdminOrganisationStatus | ''>('')
  const [sortBy, setSortBy] =
    useState<AdminOrganisationSortBy>('createdAt')
  const [sortOrder, setSortOrder] =
    useState<AdminOrganisationSortOrder>('desc')
  const [page, setPage] = useState(1)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [viewingOrganisation, setViewingOrganisation] =
    useState<AdminOrganisation | null>(null)
  const [addOrganisationOpen, setAddOrganisationOpen] = useState(false)
  const [assigningCredits, setAssigningCredits] =
    useState<AdminOrganisation | null>(null)
  const [deductingCredits, setDeductingCredits] =
    useState<AdminOrganisation | null>(null)
  const [suspending, setSuspending] = useState<AdminOrganisation | null>(null)
  
  const [reactivating, setReactivating] =
    useState<AdminOrganisation | null>(null)
  const [statusFieldErrors, setStatusFieldErrors] = useState<
    Partial<Record<'status' | 'reason', string>>
  >({})
  const deferredSearch = useDebouncedSearch(search)
  const changeStatus = useChangeAdminOrganisationStatus()
  const organisationsQuery = useAdminOrganisations({
    search: deferredSearch || undefined,
    status: status || undefined,
    page,
    limit: PAGE_SIZE,
    sortBy,
    sortOrder,
  })
  const organisations = toList<AdminOrganisation>(organisationsQuery.data?.items)
  const pagination = organisationsQuery.data?.pagination
  const isEmpty = !organisationsQuery.isPending && organisations.length === 0
  const hasFilters = Boolean(search || status)

  const resetFilters = () => {
    setSearch('')
    setStatus('')
    setPage(1)
  }

  const updateStatus = async (
    organisation: AdminOrganisation,
    nextStatus: AdminOrganisationStatus,
    reason?: string,
  ) => {
    if (nextStatus === 'SUSPENDED' && !reason?.trim()) {
      setStatusFieldErrors({
        reason: 'A reason is required when suspending an organization.',
      })
      return
    }

    setStatusFieldErrors({})

    try {
      await changeStatus.mutateAsync({
        organisationId: organisation.id,
        status: nextStatus,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      })
      setOpenMenu(null)
      setSuspending(null)
      setReactivating(null)
      showToast({
        title:
          nextStatus === 'SUSPENDED'
            ? 'Organization suspended'
            : 'Organization reactivated',
        message:
          nextStatus === 'SUSPENDED'
            ? `${organisationLabel(organisation)} can no longer use live API keys.`
            : `${organisationLabel(organisation)} is active. No new API keys were generated.`,
        variant: 'success',
      })
    } catch (error) {
      const statusError = getAdminOrganisationStatusError(error)
      const fields = statusError.fields as Partial<
        Record<'status' | 'reason', string>
      >
      setStatusFieldErrors(fields)
      showToast({
        title: statusError.message,
        message: [
          [...new Set(Object.values(fields))].join(' '),
          statusError.requestId
            ? `Request ID: ${statusError.requestId}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        variant: 'error',
      })
    }
  }

  if (viewingOrganisation) {
    return (
      <OrganisationView
        organisation={viewingOrganisation}
        onBack={() => setViewingOrganisation(null)}
      />
    )
  }

  return (
    <div className="dash">
      <header className="dash-toolbar dash-head-row">
        <div className="dash-head">
          <h1 className="dash-title">Organization Management</h1>
          <p className="dash-subtitle">
            View organizations, owners, account status, and credit balances.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setAddOrganisationOpen(true)}
        >
          Add Organization <CirclePlusIcon />
        </button>
      </header>

      <div className="dash-tabs" role="tablist">
        <span className="dash-tab is-active" role="tab" aria-selected="true">
          Organizations
        </span>
      </div>

      <div className="dash-toolbar">
        <div className="dash-filters">
          <div className="table-search">
            <input
              type="search"
              placeholder="Search organizations..."
              aria-label="Search organizations"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
            <SearchIcon />
          </div>
          <select
            className="filter-btn"
            aria-label="Filter organizations by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminOrganisationStatus | '')
              setPage(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <select
            className="filter-btn"
            aria-label="Sort organizations by"
            value={sortBy}
            onChange={(event) => {
              const field = event.target.value as AdminOrganisationSortBy
              setSortBy(field)
              setSortOrder(defaultSortOrder(sortKindFor(field)))
              setPage(1)
            }}
          >
            <option value="createdAt">Date created</option>
            <option value="businessName">Business name</option>
            <option value="creditBalance">Credit balance</option>
          </select>
          <SortOrderSelect
            label="Organization sort order"
            kind={sortKindFor(sortBy)}
            value={sortOrder}
            onChange={(order) => {
              setSortOrder(order)
              setPage(1)
            }}
          />
          {hasFilters ? (
            <button type="button" className="btn-neutral" onClick={resetFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      <AsyncState
        isPending={organisationsQuery.isPending}
        error={organisationsQuery.error}
        onRetry={() => void organisationsQuery.refetch()}
      >
        {isEmpty ? (
          <div className="meter-empty">
            <p className="meter-empty-text">
              {hasFilters
                ? 'No organizations match the selected filters.'
                : 'No organizations found.'}
            </p>
            {hasFilters ? (
              <button type="button" className="btn-primary" onClick={resetFilters}>
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div
              className="table-scroll"
              aria-busy={organisationsQuery.isFetching}
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>S/N</th>
                    <th>Business Name</th>
                    <th>Owner Name</th>
                    <th>Phone Number</th>
                    <th>Email Address</th>
                    <th>Credits</th>
                    <th>Status</th>
                    <th>Created At</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {organisations.map((organisation, index) => (
                    <tr
                      key={organisation.id}
                      {...clickableRow({
                        onOpen: () => {
                          setOpenMenu(null)
                          setViewingOrganisation(organisation)
                        },
                        // Its meter list is the slow part of the view; start it now.
                        onIntent: () =>
                          void queryClient.prefetchQuery(
                            adminOrganisationMetersQueryOptions(organisation.id),
                          ),
                      })}
                    >
                      <td>
                        {String(
                          ((pagination?.page ?? page) - 1) *
                            (pagination?.limit ?? PAGE_SIZE) +
                            index +
                            1,
                        ).padStart(2, '0')}
                      </td>
                      <td>{formatText(organisation.businessName)}</td>
                      <td>
                        {formatName(
                          organisation.owner?.firstName,
                          organisation.owner?.lastName,
                        )}
                      </td>
                      <td>
                        {formatName(
                          organisation.owner?.dialCode,
                          organisation.owner?.phone,
                        )}
                      </td>
                      <td>{formatText(organisation.owner?.email)}</td>
                      <td>{formatNumber(organisation.creditBalance)}</td>
                      <td>
                        <span
                          className={`code-badge${statusBadgeClass(
                            organisation.status,
                          )}`}
                        >
                          {formatStatusLabel(organisation.status)}
                        </span>
                      </td>
                      <td>{formatDateTime(organisation.createdAt)}</td>
                      <td className="col-actions">
                        <OrganisationRowActions
                          isOpen={openMenu === organisation.id}
                          organisation={organisation}
                          onToggle={() =>
                            setOpenMenu((current) =>
                              current === organisation.id
                                ? null
                                : organisation.id,
                            )
                          }
                          onClose={() => setOpenMenu(null)}
                          onView={() => {
                            setOpenMenu(null)
                            setViewingOrganisation(organisation)
                          }}
                          onAssignCredits={() => {
                            setOpenMenu(null)
                            setAssigningCredits(organisation)
                          }}
                          onSuspend={() => {
                            setStatusFieldErrors({})
                            setOpenMenu(null)
                            setSuspending(organisation)
                          }}
                          onReactivate={() => {
                            setStatusFieldErrors({})
                            setOpenMenu(null)
                            setReactivating(organisation)
                          }}
                          onDeductCredits={() => {
                            setOpenMenu(null)
                            setDeductingCredits(organisation)
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="pagination" aria-label="Organization pagination">
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) <= 1 ||
                  organisationsQuery.isFetching
                }
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <span className="page-gap">
                Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
                {' · '}
                {pagination?.total ?? organisations.length} total
              </span>
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) >=
                    (pagination?.totalPages ?? 1) ||
                  organisationsQuery.isFetching
                }
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          </>
        )}
      </AsyncState>

      {assigningCredits ? (
        <AssignCreditsModal
          organisation={assigningCredits}
          onClose={() => setAssigningCredits(null)}
        />
      ) : null}

      {deductingCredits ? (
        <DeductCreditsModal
          organisation={deductingCredits}
          onClose={() => setDeductingCredits(null)}
        />
      ) : null}

      {addOrganisationOpen ? (
        <AddOrganisationModal
          onClose={() => setAddOrganisationOpen(false)}
        />
      ) : null}

      {suspending ? (
        <SuspendOrganisationModal
          organisation={suspending}
          isSubmitting={changeStatus.isPending}
          fieldErrors={statusFieldErrors}
          onReasonChange={() => {
            setStatusFieldErrors((current) => {
              if (!current.reason) return current
              const next = { ...current }
              delete next.reason
              return next
            })
          }}
          onCancel={() => {
            if (!changeStatus.isPending) setSuspending(null)
          }}
          onConfirm={(reason) =>
            void updateStatus(suspending, 'SUSPENDED', reason)
          }
        />
      ) : null}

      {reactivating ? (
        <ConfirmModal
          tone="primary"
          message={`Reactivate ${organisationLabel(reactivating)}? This will not generate new API keys.`}
          confirmLabel="Reactivate"
          isSubmitting={changeStatus.isPending}
          onCancel={() => {
            if (!changeStatus.isPending) setReactivating(null)
          }}
          onConfirm={() => void updateStatus(reactivating, 'ACTIVE')}
        />
      ) : null}
    </div>
  )
}

type AddOrganisationField = 'businessName' | 'ownerEmail'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AddOrganisationModal({ onClose }: { onClose: () => void }) {
  const [businessName, setBusinessName] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<AddOrganisationField, string>>
  >({})
  const createOrganisation = useCreateAdminOrganisation()
  const { showToast } = useToast()
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!createOrganisation.isPending) onClose()
  })

  const clearFieldError = (field: AddOrganisationField) => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async () => {
    const errors: Partial<Record<AddOrganisationField, string>> = {}
    if (!businessName.trim()) {
      errors.businessName = 'Business name is required.'
    }
    if (!ownerEmail.trim()) {
      errors.ownerEmail = 'Email address is required.'
    } else if (!emailPattern.test(ownerEmail.trim())) {
      errors.ownerEmail = 'Enter a valid email address.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    try {
      await createOrganisation.mutateAsync({
        businessName: businessName.trim(),
        ownerEmail: ownerEmail.trim(),
      })
      onClose()
      showToast({
        title: 'Organization created',
        message: `${businessName.trim()} has been created.`,
        variant: 'success',
      })
    } catch (error) {
      const apiError = getCreateAdminOrganisationError(error)
      setFieldErrors(
        apiError.fields as Partial<Record<AddOrganisationField, string>>,
      )
      showToast({
        title: apiError.message,
        message: [
          [...new Set(Object.values(apiError.fields))].join(' '),
          apiError.requestId
            ? `Request ID: ${apiError.requestId}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        variant: 'error',
      })
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-organisation-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onClose} disabled={createOrganisation.isPending} />
          <h2 id="add-organisation-title" className="modal-title">
            Add Organization
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={createOrganisation.isPending}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-field">
            <label htmlFor="organisation-business-name">Business Name</label>
            <input
              id="organisation-business-name"
              className="modal-input"
              type="text"
              placeholder="Enter business name"
              value={businessName}
              disabled={createOrganisation.isPending}
              aria-invalid={Boolean(fieldErrors.businessName)}
              aria-describedby={
                fieldErrors.businessName
                  ? 'organisation-business-name-error'
                  : undefined
              }
              onChange={(event) => {
                setBusinessName(event.target.value)
                clearFieldError('businessName')
              }}
            />
            {fieldErrors.businessName ? (
              <p
                id="organisation-business-name-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.businessName}
              </p>
            ) : null}
          </div>

          <div className="modal-field">
            <label htmlFor="organisation-owner-email">Email Address</label>
            <input
              id="organisation-owner-email"
              className="modal-input"
              type="email"
              autoComplete="email"
              placeholder="Enter owner email address"
              value={ownerEmail}
              disabled={createOrganisation.isPending}
              aria-invalid={Boolean(fieldErrors.ownerEmail)}
              aria-describedby={
                fieldErrors.ownerEmail
                  ? 'organisation-owner-email-error'
                  : undefined
              }
              onChange={(event) => {
                setOwnerEmail(event.target.value)
                clearFieldError('ownerEmail')
              }}
            />
            {fieldErrors.ownerEmail ? (
              <p
                id="organisation-owner-email-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.ownerEmail}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            className="btn-primary btn-block"
            disabled={createOrganisation.isPending}
            onClick={() => void handleSubmit()}
          >
            {createOrganisation.isPending
              ? 'Adding…'
              : 'Add Organization'}
          </button>
        </div>
      </div>
    </div>
  )
}

function AssignCreditsModal({
  organisation,
  onClose,
}: {
  organisation: AdminOrganisation
  onClose: () => void
}) {
  const [amount, setAmount] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'credits', string>>
  >({})
  const adjustCredits = useAdjustOrganisationCredits()
  const { showToast } = useToast()
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!adjustCredits.isPending) onClose()
  })

  const parsedAmount = Number(amount.replace(/[^\d]/g, ''))
  const canSubmit =
    Number.isSafeInteger(parsedAmount) &&
    parsedAmount > 0 &&
    !adjustCredits.isPending

  const clearFieldError = (field: 'credits') => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async () => {
    setFieldErrors({})
    try {
      const response = await adjustCredits.mutateAsync({
        organisationId: organisation.id,
        credits: parsedAmount,
      })
      onClose()
      showToast({
        title: 'Credits adjusted',
        message: `${formatNumber(
          response.adjustment.credits,
        )} credits added to ${organisationLabel(
          organisation,
        )}. New balance: ${formatNumber(response.adjustment.balanceAfter)}.`,
        variant: 'success',
      })
    } catch (error) {
      const apiError = getAdjustOrganisationCreditsError(error)
      setFieldErrors(apiError.fields as Partial<Record<'credits', string>>)
      showToast({
        title: apiError.message,
        message: [
          [...new Set(Object.values(apiError.fields))].join(' '),
          apiError.requestId
            ? `Request ID: ${apiError.requestId}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        variant: 'error',
      })
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-credits-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onClose} disabled={adjustCredits.isPending} />
          <div>
            <h2 id="assign-credits-title" className="modal-title">
              Assign Credits
            </h2>
            <p className="modal-subtitle">
              Top up API credits for {organisationLabel(organisation)} — current
              balance: {formatNumber(organisation.creditBalance)} credits.
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={adjustCredits.isPending}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-field">
            <label htmlFor="organisation-credit-amount">Credits</label>
            <input
              id="organisation-credit-amount"
              className="modal-input"
              inputMode="numeric"
              placeholder="E.g. 500,000"
              value={amount}
              disabled={adjustCredits.isPending}
              aria-invalid={Boolean(fieldErrors.credits)}
              aria-describedby={
                fieldErrors.credits
                  ? 'organisation-credit-amount-error'
                  : undefined
              }
              onChange={(event) => {
                setAmount(event.target.value)
                clearFieldError('credits')
              }}
            />
            {fieldErrors.credits ? (
              <p
                id="organisation-credit-amount-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.credits}
              </p>
            ) : null}
          </div>

          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              onClick={onClose}
              disabled={adjustCredits.isPending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!canSubmit}
              onClick={() => void handleSubmit()}
            >
              {adjustCredits.isPending ? 'Assigning…' : 'Assign Credits'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type DeductCreditsField = 'credit' | 'description'

function DeductCreditsModal({
  organisation,
  onClose,
}: {
  organisation: AdminOrganisation
  onClose: () => void
}) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<DeductCreditsField, string>>
  >({})
  const deductCredits = useDeductOrganisationCredits()
  const { showToast } = useToast()
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!deductCredits.isPending) onClose()
  })

  const parsedAmount = Number(amount.replace(/[^\d]/g, ''))

  const clearFieldError = (field: DeductCreditsField) => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async () => {
    const errors: Partial<Record<DeductCreditsField, string>> = {}
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) {
      errors.credit = 'Enter credits greater than 0 to deduct.'
    } else if (
      typeof organisation.creditBalance === 'number' &&
      parsedAmount > organisation.creditBalance
    ) {
      errors.credit = `You cannot deduct more than the current balance of ${formatNumber(
        organisation.creditBalance,
      )} credits.`
    }
    if (!reason.trim()) {
      errors.description = 'A reason is required when deducting credits.'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    try {
      const response = await deductCredits.mutateAsync({
        organisationId: organisation.id,
        credit: parsedAmount,
        description: reason.trim(),
      })
      onClose()
      showToast({
        title: 'Credits deducted',
        message: `${formatNumber(
          response.credit,
        )} credits deducted from ${organisationLabel(organisation)}.`,
        variant: 'success',
      })
    } catch (error) {
      const apiError = getDeductOrganisationCreditsError(error)
      setFieldErrors(
        apiError.fields as Partial<Record<DeductCreditsField, string>>,
      )
      showToast({
        title: apiError.message,
        message: [
          [...new Set(Object.values(apiError.fields))].join(' '),
          apiError.requestId
            ? `Request ID: ${apiError.requestId}`
            : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        variant: 'error',
      })
    }
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deduct-credits-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onClose} disabled={deductCredits.isPending} />
          <div>
            <h2 id="deduct-credits-title" className="modal-title">
              Deduct Credits
            </h2>
            <p className="modal-subtitle">
              Deduct credits from {organisationLabel(organisation)} — current
              balance: {formatNumber(organisation.creditBalance)} credits.
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={deductCredits.isPending}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-field">
            <label htmlFor="organisation-deduct-credits">
              Credits to be deducted
            </label>
            <input
              id="organisation-deduct-credits"
              className="modal-input"
              inputMode="numeric"
              placeholder="E.g. 500,000"
              value={amount}
              disabled={deductCredits.isPending}
              aria-invalid={Boolean(fieldErrors.credit)}
              aria-describedby={
                fieldErrors.credit
                  ? 'organisation-deduct-credits-error'
                  : undefined
              }
              onChange={(event) => {
                setAmount(event.target.value)
                clearFieldError('credit')
              }}
            />
            {fieldErrors.credit ? (
              <p
                id="organisation-deduct-credits-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.credit}
              </p>
            ) : null}
          </div>

          <div className="modal-field">
            <label htmlFor="organisation-deduct-reason">
              Reason <span className="req">*</span>
            </label>
            <textarea
              id="organisation-deduct-reason"
              className="modal-input"
              rows={4}
              placeholder="Enter reason for deduction"
              value={reason}
              disabled={deductCredits.isPending}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description
                  ? 'organisation-deduct-reason-error'
                  : undefined
              }
              onChange={(event) => {
                setReason(event.target.value)
                clearFieldError('description')
              }}
            />
            {fieldErrors.description ? (
              <p
                id="organisation-deduct-reason-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              onClick={onClose}
              disabled={deductCredits.isPending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={deductCredits.isPending}
              onClick={() => void handleSubmit()}
            >
              {deductCredits.isPending ? 'Deducting…' : 'Deduct'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SuspendOrganisationModal({
  organisation,
  isSubmitting,
  fieldErrors,
  onReasonChange,
  onCancel,
  onConfirm,
}: {
  organisation: AdminOrganisation
  isSubmitting: boolean
  fieldErrors: Partial<Record<'status' | 'reason', string>>
  onReasonChange: () => void
  onCancel: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!isSubmitting) onCancel()
  })

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="suspend-organisation-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onCancel} disabled={isSubmitting} />
          <h2 id="suspend-organisation-title" className="modal-title">
            Suspend Organization
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          {fieldErrors.status ? (
            <p className="modal-field-error" role="alert">
              {fieldErrors.status}
            </p>
          ) : null}
          <p className="confirm-message">
            Suspending {organisationLabel(organisation)} will prevent its live
            API keys from being used.
          </p>
          <div className="modal-field">
            <label htmlFor="organisation-suspension-reason">
              Reason <span className="req">*</span>
            </label>
            <textarea
              id="organisation-suspension-reason"
              className="modal-input"
              rows={4}
              placeholder="E.g. Compliance review."
              value={reason}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.reason)}
              aria-describedby={
                fieldErrors.reason
                  ? 'organisation-suspension-reason-error'
                  : undefined
              }
              onChange={(event) => {
                setReason(event.target.value)
                onReasonChange()
              }}
            />
            {fieldErrors.reason ? (
              <p
                id="organisation-suspension-reason-error"
                className="modal-field-error"
                role="alert"
              >
                {fieldErrors.reason}
              </p>
            ) : null}
          </div>

          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              disabled={isSubmitting}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger-solid"
              disabled={isSubmitting}
              onClick={() => onConfirm(reason)}
            >
              {isSubmitting ? 'Please wait…' : 'Suspend'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function OrganisationRowActions({
  isOpen,
  organisation,
  onToggle,
  onClose,
  onView,
  onAssignCredits,
  onSuspend,
  onReactivate,
  onDeductCredits,
}: {
  isOpen: boolean
  organisation: AdminOrganisation
  onToggle: () => void
  onClose: () => void
  onView: () => void
  onAssignCredits: () => void
  onSuspend: () => void
  onReactivate: () => void
  onDeductCredits: () => void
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
        aria-label={`Actions for ${organisationLabel(organisation)}`}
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
            onClick={onView}
          >
            <EyeIcon /> View Organization
          </button>
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={onAssignCredits}
          >
            <CoinsIcon /> Assign Credits
          </button>
          {organisation.status === 'ACTIVE' ? (
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              onClick={onSuspend}
            >
              <BanIcon />
              Suspend Organization
            </button>
          ) : (
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              onClick={onReactivate}
            >
                <ArrowUpCircleIcon />
              Reactivate Organization
            </button>
          )}
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={onDeductCredits}
          >
            <ArrowDownCircleIcon /> Deduct Credits
          </button>
        </div>
      ) : null}
    </div>
  )
}

function OrganisationView({
  organisation,
  onBack,
}: {
  organisation: AdminOrganisation
  onBack: () => void
}) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [detailMeter, setDetailMeter] = useState<AdminOrganisationMeter | null>(
    null,
  )
  const metersQuery = useAdminOrganisationMeters(organisation.id)
  const meters = metersQuery.data?.items ?? []
  const statuses = [...new Set(meters.map((meter) => meter.status))].sort()
  const filteredMeters = meters
    .filter((meter) => {
      const query = search.trim().toLowerCase()
      return (
        (!query ||
          meter.meterNumber.toLowerCase().includes(query) ||
          meter.simNumber?.toLowerCase().includes(query)) &&
        (!status || meter.status === status)
      )
    })
    .sort((left, right) =>
      sortOrder === 'asc'
        ? left.meterNumber.localeCompare(right.meterNumber)
        : right.meterNumber.localeCompare(left.meterNumber),
    )
  const pageCount = Math.max(
    1,
    Math.ceil(filteredMeters.length / ORG_METER_PAGE_SIZE),
  )
  const pageMeters = filteredMeters.slice(
    (page - 1) * ORG_METER_PAGE_SIZE,
    page * ORG_METER_PAGE_SIZE,
  )

  const downloadMeters = () => {
    const headers = [
      'Meter Number',
      'SIM Number',
      'Meter Manufacturer',
      'Meter Model',
      'Meter Class',
      'Status',
    ]
    const rows = filteredMeters.map((meter) => [
      meter.meterNumber,
      meter.simNumber ?? '',
      meter.manufacturer ?? '',
      meter.model ?? '',
      meter.meterClass ?? '',
      meter.status,
    ])
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','),
      )
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${organisation.businessName?.trim() || 'organization'}-meters.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
  }

  return (
    <div className="dash org-view">
      <header className="dash-head org-view-heading">
        <button type="button" className="page-back" onClick={onBack}>
          <BackIcon /> Back to organizations
        </button>
        <h1 className="dash-title">Organization View</h1>
        <p className="dash-subtitle">
          Manage other organization information
        </p>
      </header>

      <div className="dash-tabs" role="tablist">
        <span className="dash-tab is-active" role="tab" aria-selected="true">
          Summary
        </span>
      </div>

      <section className="org-summary" aria-label="Organization summary">
        <span className="org-summary-icon" aria-hidden="true">
          <OrganizationBuildingIcon />
        </span>
        <div className="org-summary-copy">
          <strong>{formatText(organisation.businessName)}</strong>
          <span>
            Owner:{' '}
            {formatName(
              organisation.owner?.firstName,
              organisation.owner?.lastName,
            )}
          </span>
          <span>Created at {formatDateTime(organisation.createdAt)}</span>
        </div>
        <span
          className={`code-badge${statusBadgeClass(organisation.status)}`}
        >
          {formatStatusLabel(organisation.status)}
        </span>
      </section>

      <section className="org-meter-card" aria-labelledby="org-meter-title">
        <h2 id="org-meter-title" className="org-meter-title">
          Meter List
        </h2>
        <div className="org-meter-toolbar">
          <div className="org-meter-controls">
            <div className="table-search">
              <input
                type="search"
                placeholder="Search meter no..."
                aria-label="Search meter number or SIM number"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
              />
              <SearchIcon />
            </div>
            <SortOrderSelect
              label="Sort meter numbers"
              kind="text"
              value={sortOrder}
              onChange={setSortOrder}
            />
            <select
              className="filter-btn"
              aria-label="Filter meters by status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {statuses.map((meterStatus) => (
                <option key={meterStatus} value={meterStatus}>
                  {formatStatusLabel(meterStatus)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-outline btn-icon"
            onClick={downloadMeters}
          >
            Download <DownloadIcon />
          </button>
        </div>

        <AsyncState
          isPending={metersQuery.isPending}
          error={metersQuery.error}
          onRetry={() => void metersQuery.refetch()}
        >
          <>
            <div className="table-scroll" aria-busy={metersQuery.isFetching}>
              <table className="data-table org-meter-table">
                <thead>
                  <tr>
                    <th>S/N</th>
                    <th>Meter no</th>
                    <th>SIM Number</th>
                    <th>Meter Manufacturer</th>
                    <th>Meter Model</th>
                    <th>Meter Class</th>
                    <th>Status</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageMeters.map((meter, index) => (
                    <tr
                      key={meter.id}
                      {...clickableRow({
                        onOpen: () => {
                          setOpenMenu(null)
                          setDetailMeter(meter)
                        },
                      })}
                    >
                      <td>
                        {String(
                          (page - 1) * ORG_METER_PAGE_SIZE + index + 1,
                        ).padStart(2, '0')}
                      </td>
                      <td>{formatText(meter.meterNumber)}</td>
                      <td>{formatText(meter.simNumber)}</td>
                      <td>{formatText(meter.manufacturer)}</td>
                      <td>{formatText(meter.model)}</td>
                      <td>{formatText(meter.meterClass)}</td>
                      <td>
                        <span
                          className={`code-badge${meter.status === 'ACTIVE' ? ' is-ok' : ' is-error'}`}
                        >
                          {formatStatusLabel(meter.status)}
                        </span>
                      </td>
                      <td className="col-actions">
                        <OrganisationMeterActions
                          isOpen={openMenu === meter.id}
                          meter={meter}
                          onToggle={() =>
                            setOpenMenu((current) =>
                              current === meter.id ? null : meter.id,
                            )
                          }
                          onClose={() => setOpenMenu(null)}
                          onViewDetails={() => {
                            setOpenMenu(null)
                            setDetailMeter(meter)
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                  {filteredMeters.length === 0 ? (
                    <tr>
                      <td className="org-meter-empty" colSpan={8}>
                        {search || status
                          ? 'No meters match your search or filter.'
                          : 'No meters found for this organization.'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <nav
              className="pagination org-meter-pagination"
              aria-label="Meter pages"
            >
              <button
                type="button"
                className="page-nav"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeftIcon /> Previous
              </button>
              <span
                className="org-page-numbers"
                aria-label={`Page ${page} of ${pageCount}`}
              >
                Page {page} of {pageCount}
              </span>
              <button
                type="button"
                className="page-nav"
                disabled={page >= pageCount}
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
              >
                Next <ChevronRightIcon />
              </button>
            </nav>
          </>
        </AsyncState>
      </section>

      {detailMeter ? (
        <OrganisationMeterDetails
          meter={detailMeter}
          onClose={() => setDetailMeter(null)}
        />
      ) : null}
    </div>
  )
}

function OrganisationMeterActions({
  isOpen,
  meter,
  onToggle,
  onClose,
  onViewDetails,
}: {
  isOpen: boolean
  meter: AdminOrganisationMeter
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
        aria-label={`Actions for meter ${meter.meterNumber}`}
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
            <EyeIcon /> View Details
          </button>
        </div>
      ) : null}
    </div>
  )
}

function OrganisationMeterDetails({
  meter,
  onClose,
}: {
  meter: AdminOrganisationMeter
  onClose: () => void
}) {
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, onClose)

  return (
    <div
      className="modal-overlay org-meter-detail-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meter-details-title"
    >
      <div className="org-meter-detail-modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onClose} />
          <h2
            id="meter-details-title"
            className="org-meter-detail-title"
          >
            Meter Details
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close meter details"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="org-meter-detail-grid">
          <div>
            <PrototypeDetailItem label="Meter Number" value={meter.meterNumber} />
            <PrototypeDetailItem
              label="Meter Manufacturer"
              value={meter.manufacturer}
            />
            <PrototypeDetailItem label="Meter Model" value={meter.model} />
            <PrototypeDetailItem
              label="Meter Category"
              value={meter.meterCategory}
            />
            <PrototypeDetailItem
              label="Old SGC"
              value={meter.keyChange?.oldSgc}
            />
            <PrototypeDetailItem
              label="Old KRN"
              value={meter.keyChange?.oldKrn}
            />
            <PrototypeDetailItem
              label="Old Tariff Index"
              value={meter.keyChange?.oldTariffIndex}
            />
          </div>
          <div>
            <PrototypeDetailItem label="SIM Number" value={meter.simNumber} />
            <PrototypeDetailItem label="Meter Class" value={meter.meterClass} />
            <PrototypeDetailItem
              label="Tariff Type"
              value={formatMeterTariffType(meter.tariffType)}
            />
            <PrototypeDetailItem
              label="Status"
              value={formatStatusLabel(meter.status)}
            />
            <PrototypeDetailItem
              label="New SGC"
              value={meter.keyChange?.newSgc}
            />
            <PrototypeDetailItem
              label="New KRN"
              value={meter.keyChange?.newKrn}
            />
            <PrototypeDetailItem
              label="New Tariff Index"
              value={meter.keyChange?.newTariffIndex}
            />
          </div>
        </div>
        {meter.dualKeyChange ? (
          <section className="org-meter-dual-section">
            <h3 className="org-meter-dual-title">Dual tariff keys</h3>
            <div className="org-meter-detail-grid">
              <div>
                <PrototypeDetailItem
                  label="Dual Old SGC"
                  value={meter.dualKeyChange.oldSgc}
                />
                <PrototypeDetailItem
                  label="Dual Old KRN"
                  value={meter.dualKeyChange.oldKrn}
                />
                <PrototypeDetailItem
                  label="Dual Old Tariff Index"
                  value={meter.dualKeyChange.oldTariffIndex}
                />
              </div>
              <div>
                <PrototypeDetailItem
                  label="Dual New SGC"
                  value={meter.dualKeyChange.newSgc}
                />
                <PrototypeDetailItem
                  label="Dual New KRN"
                  value={meter.dualKeyChange.newKrn}
                />
                <PrototypeDetailItem
                  label="Dual New Tariff Index"
                  value={meter.dualKeyChange.newTariffIndex}
                />
              </div>
            </div>
          </section>
        ) : null}
        <div className="org-meter-detail-footer">
          <button type="button" className="btn-outline" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

function PrototypeDetailItem({
  label,
  value,
}: {
  label: string
  value: unknown
}) {
  return (
    <div className="org-meter-detail-item">
      <span>{label}</span>
      <p>{formatText(value)}</p>
    </div>
  )
}

function formatMeterTariffType(value?: string | null) {
  if (value === 'SINGLE_TARIFF') return 'Single tariff'
  if (value === 'DUAL_TARIFF') return 'Dual tariff'
  return formatText(value)
}

function statusBadgeClass(status?: AdminOrganisationStatus | null) {
  if (status === 'ACTIVE') return ' is-ok'
  if (status === 'SUSPENDED') return ' is-error'
  return ''
}

function organisationLabel(organisation: AdminOrganisation) {
  return organisation.businessName?.trim() || 'This organization'
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}

function EyeIcon() {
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
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </svg>
  )
}

function ChevronLeftIcon() {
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
      <path d="m15 18-6-6 6-6" />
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
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function OrganizationBuildingIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16M2 21h20" />
      <path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3" />
    </svg>
  )
}

function CoinsIcon() {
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
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" />
      <path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
    </svg>
  )
}

function CirclePlusIcon() {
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

function ArrowUpCircleIcon() {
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
      <path d="M12 16V8" />
      <path d="m8 12 4-4 4 4" />
    </svg>
  )
}

function ArrowDownCircleIcon() {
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
      <path d="M12 8v8M8 12l4 4 4-4" />
    </svg>
  )
}

function BanIcon() {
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
      <path d="M8 12h8" />
    </svg>
  )
}
