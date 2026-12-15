import { apiRequest } from '../../lib/api/client'
import type {
  DeductOrganisationCreditsInput,
  DeductOrganisationCreditsResponse,
} from './types'

export function deductOrganisationCredits(
  input: DeductOrganisationCreditsInput,
) {
  const query = new URLSearchParams({
    organisationId: input.organisationId,
    credit: String(input.credit),
    description: input.description,
  })

  return apiRequest<DeductOrganisationCreditsResponse>(
    `/admin/credit/deduction?${query.toString()}`,
    {
      method: 'POST',
    },
  )
}
