import { keepPreviousData, useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api/client'
import { patchCachedListItem } from '../../lib/optimistic'

export type AdminOrganisationStatus = 'ACTIVE' | 'SUSPENDED'
export type AdminOrganisationSortBy =
  | 'businessName'
  | 'creditBalance'
  | 'createdAt'
export type AdminOrganisationSortOrder = 'asc' | 'desc'

/**
 * The API has been observed omitting `owner` (and fields within it) for
 * organizations whose owner record is missing, so every display field is
 * treated as optional. Rendering must degrade to a placeholder rather than
 * throw — a single malformed row must not take the whole route down.
 */
export type AdminOrganisationOwner = {
  id: string
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  dialCode?: string | null
  phone?: string | null
}

export type AdminOrganisation = {
  id: string
  businessName?: string | null
  owner?: AdminOrganisationOwner | null
  creditBalance?: number | null
  status?: AdminOrganisationStatus | null
  createdAt?: string | null
}

export type AdminOrganisationListParams = {
  search?: string
  status?: AdminOrganisationStatus
  page: number
  limit: number
  sortBy?: AdminOrganisationSortBy
  sortOrder?: AdminOrganisationSortOrder
}

export type AdminOrganisationListResponse = {
  items: AdminOrganisation[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export type AdminOrganisationMeterKeyChange = {
  oldSgc?: string | number | null
  newSgc?: string | number | null
  oldKrn?: string | number | null
  newKrn?: string | number | null
  oldTariffIndex?: string | number | null
  newTariffIndex?: string | number | null
}

export type AdminOrganisationMeter = {
  id: string
  meterNumber: string
  simNumber?: string | null
  manufacturer?: string | null
  meterTypeId?: string | null
  model?: string | null
  meterClass?: string | null
  meterCategory?: string | null
  tariffType?: string | null
  status: string
  keyChange?: AdminOrganisationMeterKeyChange | null
  dualKeyChange?: AdminOrganisationMeterKeyChange | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type AdminOrganisationMeterListResponse = {
  items: AdminOrganisationMeter[]
  pagination?: {
    page: number
    limit?: number
    pageSize?: number
    total?: number
    totalItems?: number
    totalPages?: number
  }
}

const ADMIN_ORG_METER_FETCH_PAGE_SIZE = 100

export type ChangeAdminOrganisationStatusInput = {
  organisationId: string
  status: AdminOrganisationStatus
  reason?: string
}

export type AdminOrganisationStatusUpdate = {
  id: string
  status: AdminOrganisationStatus
  statusReason?: string
  updatedAt: string
}

type ChangeAdminOrganisationStatusResponse = {
  organisation: AdminOrganisationStatusUpdate
}

export type AdjustOrganisationCreditsInput = {
  organisationId: string
  credits: number
}

export type CreateAdminOrganisationInput = {
  businessName: string
  ownerEmail: string
}

export type CreateAdminOrganisationResponse = {
  organisation: AdminOrganisation
}

export type AdjustOrganisationCreditsResponse = {
  adjustment: {
    id: string
    organisationId: string
    credits: number
    balanceAfter: number
    createdBy: {
      id: string
      name: string
    }
    createdAt: string
  }
  creditHistory: {
    id: string
    source: string
    label: string | null
    credits: number
    amount: number | null
    balanceAfter: number
    createdAt: string
  }
}

type AdminOrganisationErrorPayload = {
  error?: {
    code?: string
    message?: string
    fields?: Record<string, string>
    requestId?: string
  }
}

export const adminOrganisationKeys = {
  all: ['admin-organisations'] as const,
  lists: () => ['admin-organisations', 'list'] as const,
  list: (params: AdminOrganisationListParams) =>
    ['admin-organisations', 'list', params] as const,
  meters: (organisationId: string) =>
    ['admin-organisations', 'meters', organisationId] as const,
}

function listAdminOrganisations(params: AdminOrganisationListParams) {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  })

  if (params.search) query.set('search', params.search)
  if (params.status) query.set('status', params.status)
  if (params.sortBy) query.set('sortBy', params.sortBy)
  if (params.sortOrder) query.set('sortOrder', params.sortOrder)

  return apiRequest<AdminOrganisationListResponse>(
    `/admin/organisations?${query.toString()}`,
  )
}

async function listAdminOrganisationMeters(organisationId: string) {
  const path = `/admin/organisations/meters/${encodeURIComponent(organisationId)}`
  const fetchPage = (page: number) =>
    apiRequest<AdminOrganisationMeterListResponse>(
      `${path}?page=${page}&limit=${ADMIN_ORG_METER_FETCH_PAGE_SIZE}`,
    )

  const firstPage = await fetchPage(1)
  const firstItems = Array.isArray(firstPage.items) ? firstPage.items : []
  const pagination = firstPage.pagination
  const total = pagination?.total ?? pagination?.totalItems
  const limit = pagination?.limit ?? pagination?.pageSize
  const totalPages =
    pagination?.totalPages ??
    (total !== undefined && limit ? Math.ceil(total / limit) : 1)

  if (totalPages <= 1) {
    return { items: firstItems }
  }

  const remainingPages = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      fetchPage(index + 2),
    ),
  )

  return {
    items: [
      ...firstItems,
      ...remainingPages.flatMap((response) =>
        Array.isArray(response.items) ? response.items : [],
      ),
    ],
  }
}

async function changeAdminOrganisationStatus(
  input: ChangeAdminOrganisationStatusInput,
) {
  const response = await apiRequest<ChangeAdminOrganisationStatusResponse>(
    `/admin/organisations/${encodeURIComponent(input.organisationId)}/status`,
    {
      method: 'PATCH',
      json: {
        status: input.status,
        ...(input.reason ? { reason: input.reason } : {}),
      },
    },
  )

  return response.organisation
}

export function adminOrganisationsQueryOptions(params: AdminOrganisationListParams) {
  return queryOptions({
    queryKey: adminOrganisationKeys.list(params),
    queryFn: () => listAdminOrganisations(params),
  })
}

export function useAdminOrganisations(params: AdminOrganisationListParams) {
  return useQuery({
    ...adminOrganisationsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function adminOrganisationMetersQueryOptions(organisationId: string) {
  return queryOptions({
    queryKey: adminOrganisationKeys.meters(organisationId),
    queryFn: () => listAdminOrganisationMeters(organisationId),
  })
}

export function useAdminOrganisationMeters(organisationId: string) {
  return useQuery({
    ...adminOrganisationMetersQueryOptions(organisationId),
    enabled: Boolean(organisationId),
  })
}

export function useChangeAdminOrganisationStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changeAdminOrganisationStatus,
    // Show the new status at once; undo it if the server refuses.
    onMutate: async ({ organisationId, status }) => ({
      rollback: await patchCachedListItem(
        queryClient,
        adminOrganisationKeys.lists(),
        organisationId,
        { status },
      ),
    }),
    onError: (_error, _input, context) => context?.rollback(),
    // Re-sync in the background; the action is done once the server agrees.
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: adminOrganisationKeys.lists(),
      })
    },
  })
}

function adjustOrganisationCredits(input: AdjustOrganisationCreditsInput) {
  return apiRequest<AdjustOrganisationCreditsResponse>(
    '/admin/billing/credit-adjustments',
    {
      method: 'POST',
      json: input,
    },
  )
}

function createAdminOrganisation(input: CreateAdminOrganisationInput) {
  return apiRequest<CreateAdminOrganisationResponse>('/admin/organisations', {
    method: 'POST',
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
    },
    json: input,
  })
}

export function useCreateAdminOrganisation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createAdminOrganisation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminOrganisationKeys.lists(),
      })
    },
  })
}

export function getCreateAdminOrganisationError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as AdminOrganisationErrorPayload | undefined
    : undefined

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message:
      payload?.error?.message ??
      (error instanceof Error
        ? error.message
        : 'The organization could not be created.'),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function useAdjustOrganisationCredits() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: adjustOrganisationCredits,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminOrganisationKeys.lists(),
      })
    },
  })
}

export function getAdjustOrganisationCreditsError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as AdminOrganisationErrorPayload | undefined
    : undefined

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message:
      payload?.error?.message ??
      (error instanceof Error
        ? error.message
        : 'The credit adjustment could not be completed.'),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function getAdminOrganisationStatusError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as AdminOrganisationErrorPayload | undefined
    : undefined

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message:
      payload?.error?.message ??
      (error instanceof Error
        ? error.message
        : 'The organization status could not be changed.'),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}
