import { useId, useRef, useState, type ReactNode } from 'react'
import { useDismiss } from './useDismiss'

import type { GeneratedToken, GenerateTokenInput, TokenType } from '../features/admin-meters/adminTokenQueries'
import { apiFieldsFor, buildGenerateTokenInput, getTokenFormConfig, groupFieldRows, INITIAL_TOKEN_FORM, KCT_TOKEN_COUNT_OPTIONS, KRN_OPTIONS, mapApiFieldErrors, TOKEN_TYPE_OPTIONS, validateTokenForm, type KctTokenCount, type TokenFieldErrors, type TokenFormField, type TokenFormValues, type TokenTextField, type TokenTextFieldConfig } from './tokenForm'

export interface GenerateTokenModalProps {
  isSubmitting: boolean
  fieldErrors: Record<string, string>
  generatedToken: GeneratedToken | null
  onFieldChange: (apiField: string) => void
  onClose: () => void
  onSubmit: (input: GenerateTokenInput) => void
}

export function GenerateTokenModal({
  isSubmitting,
  fieldErrors,
  generatedToken,
  onFieldChange,
  onClose,
  onSubmit,
}: GenerateTokenModalProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!isSubmitting) onClose()
  })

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
              Generate Tokens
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

        {generatedToken ? (
          <TokenResult token={generatedToken} onClose={onClose} />
        ) : (
          <TokenForm
            isSubmitting={isSubmitting}
            serverErrors={fieldErrors}
            onFieldChange={onFieldChange}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </div>
    </div>
  )
}

interface TokenFormProps {
  isSubmitting: boolean
  serverErrors: Record<string, string>
  onFieldChange: (apiField: string) => void
  onClose: () => void
  onSubmit: (input: GenerateTokenInput) => void
}

function TokenForm({
  isSubmitting,
  serverErrors,
  onFieldChange,
  onClose,
  onSubmit,
}: TokenFormProps) {
  const [values, setValues] = useState<TokenFormValues>(INITIAL_TOKEN_FORM)
  const [localErrors, setLocalErrors] = useState<TokenFieldErrors>({})
  const errors: TokenFieldErrors = {
    ...mapApiFieldErrors(values.tokenType, serverErrors),
    ...localErrors,
  }
  const config = values.tokenType ? getTokenFormConfig(values.tokenType) : null

  const clearError = (field: TokenFormField) => {
    setLocalErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    apiFieldsFor(values.tokenType, field).forEach(onFieldChange)
  }

  const setText = (field: TokenTextField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    clearError(field)
  }

  const setKctTokenCount = (kctTokenCount: KctTokenCount) => {
    setValues((prev) => ({ ...prev, kctTokenCount }))
    clearError('kctTokenCount')
  }

  const setTokenType = (tokenType: TokenType) => {
    setValues((prev) => ({ ...prev, tokenType }))
    setLocalErrors({})
    Object.keys(serverErrors).forEach(onFieldChange)
  }

  const handleSubmit = () => {
    const nextErrors = validateTokenForm(values)
    if (Object.keys(nextErrors).length > 0) {
      setLocalErrors(nextErrors)
      return
    }
    const input = buildGenerateTokenInput(values)
    if (input) onSubmit(input)
  }

  return (
    <div className="modal-body">
      <div className="modal-grid">
        <TokenTypeSelect
          value={values.tokenType}
          error={errors.tokenType}
          disabled={isSubmitting}
          onChange={setTokenType}
        />
        <TokenTextInput
          config={{ field: 'meterNumber', label: 'Meter Number', kind: 'integer' }}
          value={values.meterNumber}
          error={errors.meterNumber}
          disabled={isSubmitting}
          onChange={setText}
        />
      </div>

      {config
        ? groupFieldRows(config.fields).map((row) => (
            <div className="modal-grid" key={row.map((item) => item.field).join('-')}>
              {row.map((fieldConfig) => (
                <TokenTextInput
                  key={fieldConfig.field}
                  config={fieldConfig}
                  value={values[fieldConfig.field]}
                  error={errors[fieldConfig.field]}
                  disabled={isSubmitting}
                  onChange={setText}
                />
              ))}
            </div>
          ))
        : null}

      {config?.showKctTokenCount ? (
        <div className="modal-grid">
          <KctTokenCountSelect
            value={values.kctTokenCount}
            error={errors.kctTokenCount}
            disabled={isSubmitting}
            onChange={setKctTokenCount}
          />
        </div>
      ) : null}

      <div className="modal-grid">
        <ReasonInput
          value={values.reason}
          error={errors.reason}
          disabled={isSubmitting}
          onChange={(value) => setText('reason', value)}
        />
      </div>

      <div className="modal-foot">
        <button type="button" className="btn-outline" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={isSubmitting}
          onClick={handleSubmit}
        >
          {isSubmitting ? 'Generating…' : 'Generate'}
        </button>
      </div>
    </div>
  )
}

function TokenTypeSelect({
  value,
  error,
  disabled,
  onChange,
}: {
  value: TokenType | ''
  error?: string
  disabled: boolean
  onChange: (value: TokenType) => void
}) {
  const id = useId()

  return (
    <Field label="Token Type" htmlFor={id} error={error}>
      <select
        id={id}
        className={`modal-select${value === '' ? ' is-placeholder' : ''}`}
        value={value}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onChange={(event) => {
          const option = TOKEN_TYPE_OPTIONS.find(
            (item) => item.value === event.target.value,
          )
          if (option) onChange(option.value)
        }}
      >
        <option value="" disabled>
          Select Token Type
        </option>
        {TOKEN_TYPE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

function TokenTextInput({
  config,
  value,
  error,
  disabled,
  onChange,
}: {
  config: TokenTextFieldConfig
  value: string
  error?: string
  disabled: boolean
  onChange: (field: TokenTextField, value: string) => void
}) {
  const id = useId()

  return (
    <Field label={config.label} htmlFor={id} error={error} wide={config.wide}>
      {config.kind === 'krn' ? (
        <select
          id={id}
          className={`modal-select${value === '' ? ' is-placeholder' : ''}`}
          value={value}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onChange={(event) => onChange(config.field, event.target.value)}
        >
          <option value="" disabled>
            Select {config.label}
          </option>
          {KRN_OPTIONS.map((krn) => (
            <option key={krn} value={krn}>
              {krn}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          className="modal-input"
          inputMode={config.kind === 'decimal' ? 'decimal' : 'numeric'}
          placeholder={`Enter ${config.label}`}
          value={value}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onChange={(event) => onChange(config.field, event.target.value)}
        />
      )}
    </Field>
  )
}

function KctTokenCountSelect({
  value,
  error,
  disabled,
  onChange,
}: {
  value: KctTokenCount
  error?: string
  disabled: boolean
  onChange: (value: KctTokenCount) => void
}) {
  const id = useId()

  return (
    <Field label="Number of KCT Tokens" htmlFor={id} error={error} wide>
      <select
        id={id}
        className="modal-select"
        value={value}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onChange={(event) => {
          const option = KCT_TOKEN_COUNT_OPTIONS.find(
            (item) => item.value === event.target.value,
          )
          if (option) onChange(option.value)
        }}
      >
        {KCT_TOKEN_COUNT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

function ReasonInput({
  value,
  error,
  disabled,
  onChange,
}: {
  value: string
  error?: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const id = useId()

  return (
    <Field label="Reason" htmlFor={id} error={error} wide>
      <textarea
        id={id}
        className="modal-input"
        rows={3}
        placeholder="Enter reason"
        value={value}
        aria-invalid={Boolean(error)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

function formatTokenLabel(tokenType: TokenType) {
  return tokenType === 'Kct token' ? 'KCT token' : tokenType
}

function TokenResult({
  token,
  onClose,
}: {
  token: GeneratedToken
  onClose: () => void
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const segments = token.token ? token.token.split(/\s+/).filter(Boolean) : []
  const label = formatTokenLabel(token.tokenType as TokenType)

  const copyToken = async () => {
    if (!token.token) return
    try {
      await navigator.clipboard.writeText(token.token)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  return (
    <div className="modal-body">
      <Field label="Token Generated" wide>
        <div className="modal-input" style={{ minHeight: '88px' }} aria-live="polite">
          {segments.length === 0 ? token.message : null}
          {segments.length === 1 ? `${label}: ${segments[0]}` : null}
          {segments.length > 1 ? (
            <>
              <div>{label}:</div>
              {segments.map((segment, index) => (
                <div key={`${segment}-${index}`}>{segment}</div>
              ))}
            </>
          ) : null}
        </div>
      </Field>
      {copyState === 'failed' ? (
        <span className="modal-field-error" role="alert">
          Couldn’t copy the token. Select it and copy it manually.
        </span>
      ) : null}
      <div className="modal-foot">
        <button type="button" className="btn-outline" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={!token.token}
          onClick={() => void copyToken()}
        >
          {copyState === 'copied' ? 'Copied' : 'Copy Token'}
        </button>
      </div>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  error,
  wide,
  children,
}: {
  label: string
  htmlFor?: string
  error?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div className={`modal-field${wide ? ' modal-field-wide' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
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