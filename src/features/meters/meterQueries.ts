import { keepPreviousData, useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { ApiError, apiDownload, apiRequest } from '../../lib/api/client'
import { patchCachedListItem } from '../../lib/optimistic'

export type MeterStatus = 'ACTIVE' | 'DEACTIVATED'

export type Meter = {
  keyChange: any
  id: string
  meterNumber: string
  simNumber?: string | null
  manufacturer: string
  meterTypeId: string
  tariffType: string
  model: string
  meterClass: string
  status: MeterStatus
  oldSgc?: string
  newSgc?: string
  oldKrn?: string
  newKrn?: string
  oldTariffIndex?: string
  newTariffIndex?: string
  dualNewKrn?: string
  dualNewSgc?: string
  dualOldKrn?: string
  dualOldSgc?: string
  dualOldTariffIndex?: string
  dualNewTariffIndex?: string
  createdAt: string
  updatedAt: string
}

export type EditMeterPayload = CreateMeterInput

export type EditMeterResponse = {
  meter: {
    id: string
    meterNumber: string
    simNumber: string
    manufacturer: string
    meterTypeId: string
    model: string
    meterClass: string
    meterCategory: string
    status: MeterStatus
    keyChange: MeterKeyChange
    createdAt: string
    updatedAt: string
  }
}

export type MeterPagination = {
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

export type MeterListResponse = {
  items: Meter[]
  pagination: MeterPagination
}

export type MeterListParams = {
  page: number
  pageSize: number
  status?: MeterStatus
  search?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  date?: string
}

export type MeterExportParams = Pick<
  MeterListParams,
  'status' | 'search' | 'sortBy' | 'sortOrder' | 'date'
>

export type MeterKeyChange = {
  oldSgc: number
  newSgc: number
  oldKrn: number
  newKrn: number
  oldTariffIndex: number
  newTariffIndex: number
}

export type CreateMeterInput = {
  meterNumber: string
  tariffType: string
  simNumber?: string
  meterTypeId?: string
  keyChange: MeterKeyChange
  dualKeyChange: MeterKeyChange | null
}

export type CreatedMeter = Omit<
  Meter,
  | 'oldSgc'
  | 'newSgc'
  | 'oldKrn'
  | 'newKrn'
  | 'oldTariffIndex'
  | 'newTariffIndex'
> & {
  keyChange: MeterKeyChange
}

export type MeterDetails = CreatedMeter & {
  meterCategory: string
  dualKeyChange?: MeterKeyChange | null
}

export type UpdateMeterStatusInput = {
  status: MeterStatus
}

export type UpdateMeterStatusResponse = {
  id: string
  status: MeterStatus
  updatedAt: string
}

type MeterErrorPayload = {
  error?: {
    code?: string
    message?: string
    fields?: Record<string, string>
    requestId?: string
  }
}

// BULK UPLOAD Meter Response
export type BulkUploadMeterResponse = {
    total: number,
    successful: number,
    failed: number,
    created: Meter[],
    errors: any[]
}

async function listMeters(params: MeterListParams) {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  })
  if (params.status) query.set('status', params.status)
  if (params.search) query.set('search', params.search)
  if (params.sortBy) query.set('sortBy', params.sortBy)
  if (params.sortOrder) query.set('sortOrder', params.sortOrder)
  if (params.date) query.set('date', params.date)

  return apiRequest<MeterListResponse>(`/meters?${query.toString()}`)
}

async function exportMeters(params: MeterExportParams) {
  const query = new URLSearchParams({ format: 'csv' })
  if (params.status) query.set('status', params.status)
  if (params.search) query.set('search', params.search)
  if (params.sortBy) query.set('sortBy', params.sortBy)
  if (params.sortOrder) query.set('sortOrder', params.sortOrder)
  if (params.date) query.set('date', params.date)

  return apiDownload(`/meters/export?${query.toString()}`)
}

async function getMeter(meterId: string) {
  return apiRequest<MeterDetails>(`/meters/${encodeURIComponent(meterId)}`)
}

async function deleteMeter(id: string) {
  await apiRequest<void>(`/meters/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

async function createMeter(input: CreateMeterInput) {
  return apiRequest<CreatedMeter>('/meters', {
    method: 'POST',
    json: input,
  })
}

async function updateMeterStatus(id: string, input: UpdateMeterStatusInput) {
  return apiRequest<UpdateMeterStatusResponse>(
    `/meters/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      json: input,
    },
  )
}

async function editMeter(id: string, input: EditMeterPayload) {
  return apiRequest<EditMeterResponse>(
    `/meters/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      json: input,
    }
  )
}

async function uploadBulkMeterCSV(file: File) {
  const formData = new FormData();
  formData.append("file", file)
  return apiRequest<BulkUploadMeterResponse>(
    `/meters/bulk`,
    {
      method: 'POST',
      formData
    }
  )
}

export const meterKeys = {
  all: ['meters'] as const,
  lists: () => ['meters', 'list'] as const,
  list: (params: MeterListParams) => ['meters', 'list', params] as const,
  detail: (meterId: string) => ['meters', 'detail', meterId] as const,
}

export function metersQueryOptions(params: MeterListParams) {
  return queryOptions({
    queryKey: meterKeys.list(params),
    queryFn: () => listMeters(params),
  })
}

export function useMeters(params: MeterListParams) {
  return useQuery({
    ...metersQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function meterDetailsQueryOptions(meterId: string) {
  return queryOptions({
    queryKey: meterKeys.detail(meterId),
    queryFn: () => getMeter(meterId),
  })
}

export function useMeterDetails(meterId: string) {
  return useQuery(meterDetailsQueryOptions(meterId))
}

export function useExportMeters() {
  return useMutation({
    mutationFn: exportMeters,
  })
}

export function useDeleteMeter() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteMeter,
    // Remove the row at once; put it back if the delete fails.
    onMutate: async (id: string) => ({
      rollback: await patchCachedListItem(queryClient, meterKeys.lists(), id, null),
    }),
    onError: (_error, _id, context) => context?.rollback(),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: meterKeys.lists() })
    },
  })
}

export function useCreateMeter() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createMeter,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: meterKeys.lists() })
    },
  })
}

export function useUpdateMeterStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: MeterStatus }) =>
      updateMeterStatus(id, { status }),
    // Show the new status at once in every meter list; undo it on failure.
    onMutate: async ({ id, status }) => ({
      rollback: await patchCachedListItem(queryClient, meterKeys.lists(), id, {
        status,
      }),
    }),
    onError: (_error, _input, context) => context?.rollback(),
    onSuccess: (response) => {
      queryClient.setQueryData<MeterDetails | undefined>(
        meterKeys.detail(response.id),
        (current) => current
          ? { ...current, status: response.status, updatedAt: response.updatedAt }
          : current,
      )
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: meterKeys.lists() })
    },
  })
}

export function useEditMeter() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({id, input}: {id: string, input: EditMeterPayload}) => editMeter(id, input),
    onSuccess: (response) => {
      queryClient.setQueryData(meterKeys.detail(response.meter.id), response.meter)
      queryClient.invalidateQueries({queryKey: meterKeys.lists()})
    }
  })
}

export function getCreateMeterError(error: unknown) {
  const payload = error instanceof ApiError
    ? error.details as MeterErrorPayload | undefined
    : undefined

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message: payload?.error?.message ?? (
      error instanceof Error ? error.message : 'The meter could not be created.'
    ),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}

export function useUploadBulkMeterCSV() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) => uploadBulkMeterCSV(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: meterKeys.lists() })
    },
  })
}
