import { describe, expect, it } from 'vitest'
import { ApiError } from '../../lib/api/client'
import { formatNaira } from '../../lib/format'
import { purchasePollInterval, shouldRetryPurchaseLookup } from './billingPurchaseQueries'

describe('formatNaira', () => {
  it('shows amounts with the naira sign and separators', () => {
    expect(formatNaira(5_000_000)).toBe('₦ 5,000,000')
    expect(formatNaira(0)).toBe('₦ 0')
  })

  it('never shows a made-up amount for missing data', () => {
    expect(formatNaira(null)).toBe('—')
    expect(formatNaira(undefined)).toBe('—')
    expect(formatNaira(Number.NaN)).toBe('—')
  })
})

describe('purchase status after checkout', () => {
  it('keeps checking while payment is pending', () => {
    expect(purchasePollInterval('PENDING')).toBeGreaterThan(0)
  })

  it('stops checking once paid', () => {
    expect(purchasePollInterval('PAID')).toBe(false)
    expect(purchasePollInterval(undefined)).toBe(false)
  })

  it('does not retry a purchase that belongs to someone else', () => {
    expect(shouldRetryPurchaseLookup(0, new ApiError('Not found', 404))).toBe(false)
  })

  it('retries network or server errors a few times', () => {
    expect(shouldRetryPurchaseLookup(0, new ApiError('Bad gateway', 502))).toBe(true)
    expect(shouldRetryPurchaseLookup(3, new ApiError('Bad gateway', 502))).toBe(false)
  })
})
