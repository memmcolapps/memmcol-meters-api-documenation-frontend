import type { ReactNode } from 'react'
import { DashboardIcon, SettingsIcon } from './icons'

export type NavChild = {
  to: string
  label: string
}

export type NavItem = {
  to: string
  label: string
  icon: ReactNode
  /** When present, the item renders as an expandable group of sub-routes. */
  children?: NavChild[]
}

/**
 * Single source of truth for the dashboard sidebar.
 * Add a module here and create the matching route file under
 * `src/routes/_app/<module>.tsx` — the sidebar updates automatically.
 * Items with `children` become expandable groups; create the child
 * routes under `src/routes/_app/<module>/<child>.tsx`.
 */
export const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
  { to: '/meter', label: 'Meter', icon: <MeterIcon /> },
  { to: '/billing', label: 'Billing', icon: <BillingIcon /> },
  { to: '/logs', label: 'Logs', icon: <LogsIcon /> },
  {
    to: '/settings',
    label: 'Settings',
    icon: <SettingsIcon />,
    children: [
      { to: '/settings/api-keys', label: 'API Keys' },
      { to: '/settings/user-management', label: 'User Management' },
      { to: '/settings/profile', label: 'Profile' },
    ],
  },
]

function MeterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12 16 8" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  )
}

function BillingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  )
}

function LogsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12h3l2.5-8 4 16 2.5-8H21" />
    </svg>
  )
}

