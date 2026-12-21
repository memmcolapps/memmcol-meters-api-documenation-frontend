import { useEffect, useState, type FormEvent } from 'react'
import { Link, createFileRoute, useNavigate, useSearch } from '@tanstack/react-router'
import { Logo } from '../../../app/Logo'
import { useToast } from '../../../app/toastContext'
import {
  getSchemaFieldErrors,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIREMENTS,
  summarizeFieldErrors,
} from '../../../features/auth/schemas'
import {
  useVerifyInvitation,
  useAcceptInvitation,
  type VerifyInvitationResponse,
} from '../../../features/organisation/invitationQueries'
import { getApiErrorMessage } from '../../../lib/api/client'
import { z } from 'zod'
import { BackIcon, EyeIcon, EyeOffIcon } from '../../../app/icons'

const invitationSearchSchema = z.object({
  token: z.string(),
})

export const Route = createFileRoute('/api/invitation/setup')({
  component: InvitationSetupPage,
  validateSearch: invitationSearchSchema,
})

const invitationSetupSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  password: z.string().superRefine((password, context) => {
    if (!password.trim()) {
      context.addIssue({ code: 'custom', message: 'Password is required' })
      return
    }
    const meetsSecurityRules =
      password.length >= PASSWORD_MIN_LENGTH &&
      password.length <= PASSWORD_MAX_LENGTH &&
      /[A-Z]/.test(password) &&
      /\d/.test(password) &&
      /[^A-Za-z0-9\s]/.test(password)
    if (!meetsSecurityRules) {
      context.addIssue({ code: 'custom', message: PASSWORD_REQUIREMENTS })
    }
  }),
})

type InvitationSetupField = 'firstName' | 'lastName' | 'password'

function InvitationSetupPage() {
  const { token } = useSearch({ from: Route.fullPath })
  const navigate = useNavigate()
  const { showToast } = useToast()
  const verifyInvitation = useVerifyInvitation()
  const acceptInvitation = useAcceptInvitation()

  const [invitationData, setInvitationData] = useState<VerifyInvitationResponse | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<InvitationSetupField, string>>>({})
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (!token) return
    verifyInvitation.mutate(token, {
      onSuccess: (data: VerifyInvitationResponse) => setInvitationData(data),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const clearFieldError = (field: InvitationSetupField) => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFieldErrors({})

    const data = new FormData(event.currentTarget)
    const result = invitationSetupSchema.safeParse({
      firstName: String(data.get('firstName') ?? ''),
      lastName: String(data.get('lastName') ?? ''),
      password: String(data.get('password') ?? ''),
    })

    if (!result.success) {
      const errors = getSchemaFieldErrors<InvitationSetupField>(result.error)
      setFieldErrors(errors)
      showToast({
        title: 'Review the highlighted fields',
        message: summarizeFieldErrors(errors),
        variant: 'error',
      })
      return
    }

    if (!invitationData) return

    try {
      await acceptInvitation.mutateAsync({
        email: invitationData.email,
        firstName: result.data.firstName,
        lastName: result.data.lastName,
        password: result.data.password,
      })
      showToast({
        title: 'Account created',
        message: 'Your account has been set up successfully. You can now sign in.',
        variant: 'success',
      })
      await navigate({ to: '/login' })
    } catch (error) {
      showToast({
        title: 'Setup failed',
        message: getApiErrorMessage(error),
        variant: 'error',
      })
    }
  }

  const errorFor = (field: InvitationSetupField) => fieldErrors[field]

  if (!token) {
    return (
      <div className="auth-wrap">
        <header className="auth-head">
          <Logo className="auth-brand-logo" />
          <p className="auth-tagline">We Make Meter Communication seamless</p>
        </header>
        <section className="auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title" className="auth-title">Invalid Link</h1>
          <p className="auth-subtitle">
            This invitation link is missing a valid token. Please check your email and try again.
          </p>
          <p className="auth-back">
            <Link to="/login" className="auth-back-link"><BackIcon /> Back to login</Link>
          </p>
        </section>
      </div>
    )
  }

  if (verifyInvitation.isPending) {
    return (
      <div className="auth-wrap">
        <header className="auth-head">
          <Logo className="auth-brand-logo" />
          <p className="auth-tagline">We Make Meter Communication seamless</p>
        </header>
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="async-state" role="status" aria-live="polite">
            <span className="async-spinner" aria-hidden="true" />
            <p>Verifying your invitation…</p>
          </div>
        </section>
      </div>
    )
  }

  if (verifyInvitation.isError || !invitationData) {
    return (
      <div className="auth-wrap">
        <header className="auth-head">
          <Logo className="auth-brand-logo" />
          <p className="auth-tagline">We Make Meter Communication seamless</p>
        </header>
        <section className="auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title" className="auth-title">Invalid or Expired Invitation</h1>
          <p className="auth-subtitle">
            {verifyInvitation.isError
              ? getApiErrorMessage(verifyInvitation.error)
              : 'This invitation link is invalid or has expired. Please request a new one.'}
          </p>
          <p className="auth-back">
            <Link to="/login" className="auth-back-link"><BackIcon /> Back to login</Link>
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="auth-wrap">
      <header className="auth-head">
        <Logo className="auth-brand-logo" />
        <p className="auth-tagline">We Make Meter Communication seamless</p>
      </header>

      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="auth-title">Set Up Your Account</h1>
        <p className="auth-subtitle">
          You&rsquo;ve been invited to join <strong>{invitationData.organisationName}</strong> as a {invitationData.role.toLowerCase()}.
          Complete your details below.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="invitationEmail">Email Address</label>
            <input
              id="invitationEmail"
              type="email"
              className="auth-input"
              value={invitationData.email}
              readOnly
              autoComplete="email"
              aria-readonly="true"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="firstName">First Name</label>
            <input
              id="firstName"
              type="text"
              name="firstName"
              autoComplete="given-name"
              placeholder="Enter first name"
              required
              aria-invalid={Boolean(errorFor('firstName'))}
              onChange={() => clearFieldError('firstName')}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="lastName">Last Name</label>
            <input
              id="lastName"
              type="text"
              name="lastName"
              autoComplete="family-name"
              placeholder="Enter last name"
              required
              aria-invalid={Boolean(errorFor('lastName'))}
              onChange={() => clearFieldError('lastName')}
            />
          </div>

          <div className="auth-field">
            <label htmlFor="setupPassword">Password</label>
            <div className={`auth-input-group${errorFor('password') ? ' is-invalid' : ''}`}>
              <input
                id="setupPassword"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="Enter your password"
                required
                minLength={PASSWORD_MIN_LENGTH}
                maxLength={PASSWORD_MAX_LENGTH}
                aria-invalid={Boolean(errorFor('password'))}
                aria-describedby="password-requirements"
                onChange={() => clearFieldError('password')}
              />
              <button
                type="button"
                className="auth-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeIcon /> : <EyeOffIcon />}
              </button>
            </div>
            <p id="password-requirements" className="auth-field-hint">
              {PASSWORD_REQUIREMENTS}
            </p>
          </div>

          {/* <div className="auth-field">
            <label htmlFor="confirmPassword">Confirm Password</label>
            <div className={`auth-input-group${errorFor('confirmPassword') ? ' is-invalid' : ''}`}>
              <input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirm password"
                required
                aria-invalid={Boolean(errorFor('confirmPassword'))}
                onChange={() => clearFieldError('confirmPassword')}
              />
              <button
                type="button"
                className="auth-toggle"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                aria-pressed={showConfirm}
                onClick={() => setShowConfirm((value) => !value)}
              >
                {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
              </button>
            </div>
          </div> */}

          <button type="submit" className="auth-submit" disabled={acceptInvitation.isPending}>
            {acceptInvitation.isPending ? 'Setting up account…' : 'Complete Setup'}
          </button>
        </form>

        <p className="auth-back">
          <Link to="/login" className="auth-back-link"><BackIcon /> Back to login</Link>
        </p>
      </section>
    </div>
  )
}

