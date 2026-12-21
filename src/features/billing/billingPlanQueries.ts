import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient, queryOptions } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api/client'
import { billingOverviewKeys } from './billingOverviewQueries'
import { patchCachedListItem } from '../../lib/optimistic'

export type BillingPlanStatus = 'ACTIVE' | 'INACTIVE'

export type BillingPlan = {
  id: string
  name: string
  description: string
  amount: number | null
  credits: number | null
  features: string[]
  cta: string
  status: BillingPlanStatus
  createdBy?: {
    id: string
    name: string
  }
  createdAt: string
  updatedAt: string
}

export type CreateBillingPlanInput = Pick<
  BillingPlan,
  'name' | 'description' | 'amount' | 'credits' | 'features' | 'cta' | 'status'
>

export type ChangeBillingPlanStatusInput = {
  planId: string
  status: BillingPlanStatus
  reason?: string
}

export type UpdateBillingPlanInput = CreateBillingPlanInput & {
  planId: string
}

export type BillingPlanUpdate = CreateBillingPlanInput & Pick<
  BillingPlan,
  'id' | 'updatedAt'
>

export type BillingPlanStatusUpdate = Pick<
  BillingPlan,
  'id' | 'status' | 'updatedAt'
> & {
  statusReason?: string
}

type CreateBillingPlanResponse = {
  plan: BillingPlan
}

type ChangeBillingPlanStatusResponse = {
  plan: BillingPlanStatusUpdate
}

type UpdateBillingPlanResponse = {
  plan: BillingPlanUpdate
}

export type AdminBillingPlanListParams = {
  search?: string
  status?: BillingPlanStatus
  page: number
  limit: number
}

export type AdminBillingPlanListResponse = {
  items: BillingPlan[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

type BillingPlanErrorPayload = {
  error?: {
    code?: string
    message?: string
    fields?: Record<string, string>
    requestId?: string
  }
}

export const billingPlanKeys = {
  all: ['billing-plans'] as const,
  adminLists: () => ['billing-plans', 'admin-list'] as const,
  adminList: (params: AdminBillingPlanListParams) =>
    ['billing-plans', 'admin-list', params] as const,
  detail: (id: string) => ['billing-plans', 'detail', id] as const,
}

async function createBillingPlan(input: CreateBillingPlanInput) {
  const response = await apiRequest<CreateBillingPlanResponse>(
    '/admin/billing/plans',
    {
      method: 'POST',
      json: input,
    },
  )
  return response.plan
}

async function listAdminBillingPlans(params: AdminBillingPlanListParams) {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  })
  if (params.search) query.set('search', params.search)
  if (params.status) query.set('status', params.status)

  return apiRequest<AdminBillingPlanListResponse>(
    `/admin/billing/plans?${query.toString()}`,
  )
}

async function updateBillingPlan(input: UpdateBillingPlanInput) {
  const { planId, ...plan } = input
  const response = await apiRequest<UpdateBillingPlanResponse>(
    `/admin/billing/plans/${encodeURIComponent(planId)}`,
    {
      method: 'PATCH',
      json: plan,
    },
  )
  return response.plan
}

async function changeBillingPlanStatus(input: ChangeBillingPlanStatusInput) {
  const response = await apiRequest<ChangeBillingPlanStatusResponse>(
    `/admin/billing/plans/${encodeURIComponent(input.planId)}/status`,
    {
      method: 'PATCH',
      json: {
        status: input.status,
        ...(input.reason ? { reason: input.reason } : {}),
      },
    },
  )
  return response.plan
}

export function useCreateBillingPlan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createBillingPlan,
    onSuccess: async (plan) => {
      queryClient.setQueryData(billingPlanKeys.detail(plan.id), plan)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: billingPlanKeys.adminLists() }),
        queryClient.invalidateQueries({ queryKey: billingOverviewKeys.all }),
      ])
    },
  })
}

export function adminBillingPlansQueryOptions(
  params: AdminBillingPlanListParams,
  queryClient: QueryClient,
) {
  return queryOptions({
    queryKey: billingPlanKeys.adminList(params),
    queryFn: async () => {
      const response = await listAdminBillingPlans(params)
      // Seed each plan's detail so opening a plan shows it at once.
      response.items.forEach((plan) => {
        queryClient.setQueryData(billingPlanKeys.detail(plan.id), plan)
      })
      return response
    },
  })
}

export function useAdminBillingPlans(params: AdminBillingPlanListParams) {
  const queryClient = useQueryClient()

  return useQuery({
    ...adminBillingPlansQueryOptions(params, queryClient),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateBillingPlan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateBillingPlan,
    onSuccess: async (plan) => {
      queryClient.setQueryData<BillingPlan>(
        billingPlanKeys.detail(plan.id),
        (current) => current ? { ...current, ...plan } : current,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: billingPlanKeys.adminLists() }),
        queryClient.invalidateQueries({ queryKey: billingOverviewKeys.all }),
      ])
    },
  })
}

export function useChangeBillingPlanStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changeBillingPlanStatus,
    // Show the new status at once; undo it if the server refuses.
    onMutate: async ({ planId, status }) => ({
      rollback: await patchCachedListItem(
        queryClient,
        billingPlanKeys.adminLists(),
        planId,
        { status },
      ),
    }),
    onError: (_error, _input, context) => context?.rollback(),
    onSuccess: (plan) => {
      queryClient.setQueryData<BillingPlan>(
        billingPlanKeys.detail(plan.id),
        (current) => current ? { ...current, ...plan } : current,
      )
    },
    // Re-sync in the background; the action is done once the server agrees.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: billingPlanKeys.adminLists() })
      void queryClient.invalidateQueries({ queryKey: billingOverviewKeys.all })
    },
  })
}

export function getBillingPlanError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as BillingPlanErrorPayload | undefined
    : undefined

  return {
    code: payload?.error?.code,
    message: payload?.error?.message ?? (
      error instanceof Error ? error.message : 'The billing plan could not be created.'
    ),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function getBillingPlanStatusError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as BillingPlanErrorPayload | undefined
    : undefined

  return {
    code: payload?.error?.code,
    message: payload?.error?.message ?? (
      error instanceof Error ? error.message : 'The plan status could not be changed.'
    ),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function getBillingPlanUpdateError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as BillingPlanErrorPayload | undefined
    : undefined

  return {
    code: payload?.error?.code,
    message: payload?.error?.message ?? (
      error instanceof Error ? error.message : 'The billing plan could not be updated.'
    ),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function getCachedBillingPlan(queryClient: QueryClient, id: string) {
  return queryClient.getQueryData<BillingPlan>(billingPlanKeys.detail(id))
}
