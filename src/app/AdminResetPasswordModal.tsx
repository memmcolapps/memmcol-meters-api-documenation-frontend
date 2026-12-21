import { useState, type FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { PASSWORD_REQUIREMENTS } from '../features/auth/schemas'
import { BackIcon, EyeIcon, EyeOffIcon } from './icons'

export type AdminResetPasswordField = 'resetToken' | 'password'

export function AdminResetPasswordModal({
  resetToken,
  isSubmitting = false,
  fieldErrors = {},
  onFieldChange,
  onSubmit,
}: {
  resetToken: string
  isSubmitting?: boolean
  fieldErrors?: Partial<Record<AdminResetPasswordField, string>>
  onFieldChange?: (field: AdminResetPasswordField) => void
  onSubmit: (resetToken: string, password: string) => void
}) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const canSubmit = resetToken.trim() !== '' && password.trim() !== '' && !isSubmitting

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (canSubmit) onSubmit(resetToken, password)
  }

  return (
    <section className="auth-card" aria-labelledby="admin-reset-password-title">
      <h1 id="admin-reset-password-title" className="auth-title">
        Reset Password
      </h1>
      <p className="auth-subtitle">
        Enter your new password below to complete the reset.
      </p>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-field">
          <label htmlFor="adminPassword">
            New Password <span className="req">*</span>
          </label>
          <div className={`auth-input-group${fieldErrors.password ? ' is-invalid' : ''}`}>
            <input
              id="adminPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                onFieldChange?.('password')
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              disabled={isSubmitting}
            />
            <button
              type="button"
              className="auth-toggle"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((v) => !v)}
              disabled={isSubmitting}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          <p id="admin-password-requirements" className="auth-field-hint">
            {PASSWORD_REQUIREMENTS}
          </p>
          {fieldErrors.password ? (
            <span className="modal-field-error" role="alert">
              {fieldErrors.password}
            </span>
          ) : null}
        </div>

        <button type="submit" className="auth-submit" disabled={!canSubmit}>
          {isSubmitting ? 'Resetting…' : 'Reset Password'}
        </button>
      </form>

      <p className="auth-back">
        <Link to="/admin/login" className="auth-back-link">
          <BackIcon /> Back to login
        </Link>
      </p>
    </section>
  )
}

