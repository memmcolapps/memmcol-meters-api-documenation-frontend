import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../lib/api/client'
import { adminOrganisationKeys } from '../admin-organisations/adminOrganisationQueries'
import { deductOrganisationCredits } from './adminCreditDeductionService'

export type {
  DeductOrganisationCreditsInput,
  DeductOrganisationCreditsResponse,
} from './types'

type DeductOrganisationCreditsErrorPayload = {
  error?: {
    code?: string
    message?: string
    fields?: Record<string, string>
    requestId?: string
  }
}

export function useDeductOrganisationCredits() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deductOrganisationCredits,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminOrganisationKeys.lists(),
      })
    },
  })
}

export function getDeductOrganisationCreditsError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as DeductOrganisationCreditsErrorPayload | undefined
    : undefined
  const rawFields = payload?.error?.fields ?? {}
  const fields: Record<string, string> = {}

  if (rawFields.credit) fields.credit = rawFields.credit
  else if (rawFields.credits) fields.credit = rawFields.credits

  if (rawFields.description) fields.description = rawFields.description
  else if (rawFields.reason) fields.description = rawFields.reason

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message:
      payload?.error?.message ??
      (error instanceof Error
        ? error.message
        : 'The credits could not be deducted.'),
    fields,
    requestId: payload?.error?.requestId,
  }
}
