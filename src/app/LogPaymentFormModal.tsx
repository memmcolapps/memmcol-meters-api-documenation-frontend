import { useRef, useState } from 'react'
import { useDismiss } from './useDismiss'
import { NigeriaFlagIcon } from './PlanFormModal'
import { useAdminOrganisations } from '../features/admin-organisations/adminOrganisationQueries'
import { useAdminBillingPlans } from '../features/billing/billingPlanQueries'
import type { LogManualBillingPurchaseInput } from '../features/billing/billingPurchaseQueries'

const CUSTOM_PLAN = 'custom'

export type LogPaymentFormField = 'orgId' | 'planId' | 'amount' | 'credit'

export function LogPaymentFormModal({
  isSubmitting = false,
  fieldErrors = {},
  onFieldChange,
  onClose,
  onSubmit,
}: {
  isSubmitting?: boolean
  fieldErrors?: Partial<Record<LogPaymentFormField, string>>
  onFieldChange?: (field: LogPaymentFormField) => void
  onClose: () => void
  onSubmit: (values: LogManualBillingPurchaseInput) => void
}) {
  const [organisationId, setOrganisationId] = useState('')
  const [planId, setPlanId] = useState('')
  const [catalogPlanId, setCatalogPlanId] = useState('')
  const [amount, setAmount] = useState('')
  const [credits, setCredits] = useState('')
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, onClose)

  const organisationsQuery = useAdminOrganisations({ page: 1, limit: 100 })
  const plansQuery = useAdminBillingPlans({ page: 1, limit: 100 })
  const organisations = organisationsQuery.data?.items ?? []
  const plans = plansQuery.data?.items ?? []

  const isCustomPlan = planId === CUSTOM_PLAN

  const selectPlan = (value: string) => {
    setPlanId(value)
    if (value === CUSTOM_PLAN) return
    setCatalogPlanId(value)
    const plan = plans.find((item) => item.id === value)
    if (plan) {
      setAmount(String(plan.amount))
      setCredits(String(plan.credits))
    }
  }

  const amountNumber = parsePaymentNumber(amount)
  const creditNumber = parsePaymentNumber(credits)
  const selectedPlanId = planId === CUSTOM_PLAN ? catalogPlanId : planId
  const canSubmit =
    organisationId !== '' &&
    selectedPlanId !== '' &&
    amountNumber > 0 &&
    creditNumber > 0

  const handleSubmit = () => {
    if (!canSubmit) return
    onSubmit({
      orgId: organisationId,
      planId: selectedPlanId,
      amount: amountNumber,
      credit: creditNumber,
    })
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="log-payment-title">
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <h2 id="log-payment-title" className="modal-title">
            Log Payment
          </h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose} disabled={isSubmitting}>
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-field">
            <label>Organization </label>
            <select
              className="modal-select"
              value={organisationId}
              onChange={(e) => {
                setOrganisationId(e.target.value)
                onFieldChange?.('orgId')
              }}
              disabled={isSubmitting}
            >
              <option value="">
                {organisationsQuery.isPending ? 'Loading organizations…' : 'Select an organization'}
              </option>
              {organisations.map((organisation) => (
                <option key={organisation.id} value={organisation.id}>
                  {organisation.businessName || organisation.id}
                </option>
              ))}
            </select>
            {fieldErrors.orgId ? (
              <span className="modal-field-error" role="alert">{fieldErrors.orgId}</span>
            ) : null}
          </div>

          <div className="modal-field">
            <label>Plan </label>
            <select
              className="modal-select"
              value={planId}
              onChange={(e) => {
                selectPlan(e.target.value)
                onFieldChange?.('planId')
              }}
              disabled={isSubmitting}
            >
              <option value="">
                {plansQuery.isPending ? 'Loading plans…' : 'Select a plan'}
              </option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
              <option value={CUSTOM_PLAN}>Custom Plan</option>
            </select>
            {fieldErrors.planId ? (
              <span className="modal-field-error" role="alert">{fieldErrors.planId}</span>
            ) : null}
          </div>

          <div className="modal-field">
            <label>Amount </label>
            <div className="amount-input">
              <span className="amount-prefix" aria-hidden="true">
                <NigeriaFlagIcon /> ₦
              </span>
              <input
                inputMode="numeric"
                placeholder="E.g. 10,000,000"
                aria-label="Amount in naira"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value)
                  onFieldChange?.('amount')
                }}
                disabled={isSubmitting || !isCustomPlan}
              />
            </div>
            {fieldErrors.amount ? (
              <span className="modal-field-error" role="alert">{fieldErrors.amount}</span>
            ) : null}
          </div>

          <div className="modal-field">
            <label>Credits</label>
            <input
              className="modal-input"
              inputMode="numeric"
              placeholder="E.g. 100,000"
              value={credits}
              onChange={(e) => {
                setCredits(e.target.value)
                onFieldChange?.('credit')
              }}
              disabled={isSubmitting || !isCustomPlan}
            />
            {fieldErrors.credit ? (
              <span className="modal-field-error" role="alert">{fieldErrors.credit}</span>
            ) : null}
          </div>

          <div className="modal-foot">
            <button type="button" className="btn-neutral" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!canSubmit || isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting ? 'Saving…' : 'Log'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function parsePaymentNumber(value: string) {
  const parsed = Number(value.replaceAll(',', '').trim())
  return Number.isFinite(parsed) ? parsed : 0
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}
