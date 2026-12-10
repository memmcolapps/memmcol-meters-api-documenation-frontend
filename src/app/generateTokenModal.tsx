import { useRef, useState } from 'react'
import { useDismiss } from './useDismiss'

export interface GenerateTokenFormValues {
  tokenType: string
  meterNumbers: string
  krn1: string
  krn2: string
  initialSgc: string
  newSgc: string
  initialTariffIndex: string
  newTariffIndex: string
  unit: string
  reason: string
}

export type GenerateTokenField = keyof GenerateTokenFormValues

const tokenTypes = ['Credit Token', 'Clear Tamper Token', 'Key Change Token']
const krnOptions = ['STS6', 'STS5']
const HARDCODED_TOKEN_DIGITS = '1234567890092873'

export function GenerateTokenModal({
  title = 'Generate Tokens',
  submitLabel = 'Generate',
  submittingLabel = 'Generating…',
  initial,
  isSubmitting = false,
  fieldErrors = {},
  onFieldChange,
  onClose,
  onSubmit,
}: {
  title?: string
  submitLabel?: string
  submittingLabel?: string
  initial?: Partial<GenerateTokenFormValues>
  isSubmitting?: boolean
  fieldErrors?: Partial<Record<GenerateTokenField, string>>
  onFieldChange?: (field: GenerateTokenField) => void
  onClose: () => void
  onSubmit: (values: GenerateTokenFormValues, generatedToken: string) => void
}) {
  const [step, setStep] = useState<'form' | 'result'>('form')
  const [generatedTokenText, setGeneratedTokenText] = useState('')
  const [form, setForm] = useState<GenerateTokenFormValues>({
    tokenType: initial?.tokenType ?? '',
    meterNumbers: initial?.meterNumbers ?? '',
    krn1: initial?.krn1 ?? '',
    krn2: initial?.krn2 ?? '',
    initialSgc: initial?.initialSgc ?? '',
    newSgc: initial?.newSgc ?? '',
    initialTariffIndex: initial?.initialTariffIndex ?? '',
    newTariffIndex: initial?.newTariffIndex ?? '',
    unit: initial?.unit ?? '',
    reason: initial?.reason ?? '',
  })

  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, onClose)

  const set = (key: GenerateTokenField, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    onFieldChange?.(key)
  }

  const canSubmit = Boolean(
    form.tokenType.trim() &&
    form.meterNumbers.trim() &&
    form.krn1.trim() &&
    form.krn2.trim() &&
    form.initialSgc.trim() &&
    form.newSgc.trim() &&
    form.initialTariffIndex.trim() &&
    form.newTariffIndex.trim() &&
    form.unit.trim() &&
    form.reason.trim(),
  )

  const handleSubmit = () => {
    if (!canSubmit) return
    const trimmedValues: GenerateTokenFormValues = {
      tokenType: form.tokenType.trim(),
      meterNumbers: form.meterNumbers.trim(),
      krn1: form.krn1.trim(),
      krn2: form.krn2.trim(),
      initialSgc: form.initialSgc.trim(),
      newSgc: form.newSgc.trim(),
      initialTariffIndex: form.initialTariffIndex.trim(),
      newTariffIndex: form.newTariffIndex.trim(),
      unit: form.unit.trim(),
      reason: form.reason.trim(),
    }

    const label = trimmedValues.tokenType.toLowerCase().endsWith('token')
      ? trimmedValues.tokenType
      : `${trimmedValues.tokenType} token`
    const formattedLabel = label.charAt(0).toUpperCase() + label.slice(1)
    const tokenDisplay = `${formattedLabel}: ${HARDCODED_TOKEN_DIGITS}`

    setGeneratedTokenText(tokenDisplay)
    setStep('result')
    onSubmit(trimmedValues, tokenDisplay)
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="generate-token-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="generate-token-title" className="modal-title">
              {title}
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>

        {step === 'result' ? (
          <div className="modal-body">
            <Field label="Token Generated" className="modal-field-wide">
              <div className="modal-input" style={{ minHeight: '88px' }}>
                {generatedTokenText || `Credit token: ${HARDCODED_TOKEN_DIGITS}`}
              </div>
            </Field>

            <div className="modal-foot">
              <button
                type="button"
                className="btn-outline"
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div className="modal-grid">
              <Field label="Token Type" error={fieldErrors.tokenType}>
                <select
                  className={`modal-select${form.tokenType === '' ? ' is-placeholder' : ''}`}
                  value={form.tokenType}
                  onChange={(e) => set('tokenType', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.tokenType)}
                  disabled={isSubmitting}
                >
                  <option value="" disabled>
                    Select Token Type
                  </option>
                  {tokenTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Meter Numbers" error={fieldErrors.meterNumbers}>
                <input
                  className="modal-input"
                  placeholder="Enter Meter Numbers"
                  value={form.meterNumbers}
                  onChange={(e) => set('meterNumbers', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.meterNumbers)}
                  disabled={isSubmitting}
                />
              </Field>
            </div>

            <div className="modal-grid">
              <Field label="KRN 1" error={fieldErrors.krn1}>
                <select
                  className={`modal-select${form.krn1 === '' ? ' is-placeholder' : ''}`}
                  value={form.krn1}
                  onChange={(e) => set('krn1', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.krn1)}
                  disabled={isSubmitting}
                >
                  <option value="" disabled>
                    Select KRN 1
                  </option>
                  {krnOptions.map((krn) => (
                    <option key={krn} value={krn}>
                      {krn}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="KRN 2" error={fieldErrors.krn2}>
                <select
                  className={`modal-select${form.krn2 === '' ? ' is-placeholder' : ''}`}
                  value={form.krn2}
                  onChange={(e) => set('krn2', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.krn2)}
                  disabled={isSubmitting}
                >
                  <option value="" disabled>
                    Select KRN 2
                  </option>
                  {krnOptions.map((krn) => (
                    <option key={krn} value={krn}>
                      {krn}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="modal-grid">
              <Field label="Initial SGC" error={fieldErrors.initialSgc}>
                <input
                  className="modal-input"
                  placeholder="Enter Initial SGC"
                  value={form.initialSgc}
                  onChange={(e) => set('initialSgc', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.initialSgc)}
                  disabled={isSubmitting}
                />
              </Field>

              <Field label="New SGC" error={fieldErrors.newSgc}>
                <input
                  className="modal-input"
                  placeholder="Enter New SGC"
                  value={form.newSgc}
                  onChange={(e) => set('newSgc', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.newSgc)}
                  disabled={isSubmitting}
                />
              </Field>
            </div>

            <div className="modal-grid">
              <Field label="Initial Tariff Index" error={fieldErrors.initialTariffIndex}>
                <input
                  className="modal-input"
                  placeholder="Enter Initial Tariff Index"
                  value={form.initialTariffIndex}
                  onChange={(e) => set('initialTariffIndex', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.initialTariffIndex)}
                  disabled={isSubmitting}
                />
              </Field>

              <Field label="NewTariff Index" error={fieldErrors.newTariffIndex}>
                <input
                  className="modal-input"
                  placeholder="Enter NewTariff Index"
                  value={form.newTariffIndex}
                  onChange={(e) => set('newTariffIndex', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.newTariffIndex)}
                  disabled={isSubmitting}
                />
              </Field>
            </div>

            <div className="modal-grid">
              <Field
                label="Unit"
                error={fieldErrors.unit}
                className="modal-field-wide"
              >
                <input
                  className="modal-input"
                  placeholder="Enter Unit"
                  value={form.unit}
                  onChange={(e) => set('unit', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.unit)}
                  disabled={isSubmitting}
                />
              </Field>
            </div>

            <div className="modal-grid">
              <Field
                label="Reason"
                error={fieldErrors.reason}
                className="modal-field-wide"
              >
                <textarea
                  className="modal-input"
                  rows={3}
                  placeholder="Enter reason"
                  value={form.reason}
                  onChange={(e) => set('reason', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.reason)}
                  disabled={isSubmitting}
                />
              </Field>
            </div>

            <div className="modal-foot">
              <button
                type="button"
                className="btn-outline"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!canSubmit || isSubmitting}
                onClick={handleSubmit}
              >
                {isSubmitting ? submittingLabel : submitLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({
  label,
  required,
  error,
  className,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={`modal-field${className ? ` ${className}` : ''}`}>
      <label>
        {label} {required ? <span className="req">*</span> : null}
      </label>
      {children}
      {error ? (
        <span className="modal-field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}

export function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}