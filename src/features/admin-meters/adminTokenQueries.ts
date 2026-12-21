import { useCallback, useRef } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api/client'

export type TokenType = 'Credit token' | 'Kct token' | 'Clear tamper token'

export const TOKEN_TYPES: readonly TokenType[] = [
  'Credit token',
  'Kct token',
  'Clear tamper token',
]

export type CreditTokenInput = {
  tokenType: 'Credit token'
  meterNo: string
  meterType1: string
  meterType: string
  oldSgc: number
  sgc: number
  oldTi: number
  ti: number
  amount: number
  reason: string
}

export type KctTokenInput = {
  tokenType: 'Kct token'
  meterType: string
  tometerType: string
  meterNo: string
  sgc: number
  tosgc: number
  ti: number
  toti: number
  allow: boolean
  allowkrn: boolean
  reason: string
}

export type ClearTamperTokenInput = {
  tokenType: 'Clear tamper token'
  meterType: string
  meterNo: string
  sgc: number
  sbc: number
  ti: number
  amount: number
  reason: string
}

export type GenerateTokenInput =
  | CreditTokenInput
  | KctTokenInput
  | ClearTamperTokenInput

export type GeneratedToken = {
  tokenType: TokenType
  token: string | null
  message: string
  timestamp: string | null
  organisationName: string | null
}

export type TokenGenerationRequest = {
  id: string
  requestPath: string
  idempotencyKey: string
  tokenType: string
  organisationId: string
  organisationName: string
   token?: string | null
  generatedBy?: string | { id?: string; name?: string } | null
  meterNo: string
  meterType: string | null
  meterType1: string | null
  toMeterType: string | null
  oldSgc: number | null
  sgc: number | null
  toSgc: number | null
  oldTi: number | null
  ti: number | null
  toTi: number | null
  sbc: number | null
  unit: number | null
  reason: string
  allow: boolean | null
  allowKrn: boolean | null
  createdAt: string
  completedAt: string | null
}

export type TokenGenerationListParams = {
  search?: string
  tokenType?: TokenType
  page: number
  limit: number
}

export type TokenGenerationListResponse = {
  items: TokenGenerationRequest[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

type TokenGenerationErrorPayload = {
  error?: {
    code?: string
    message?: string
    fields?: Record<string, string>
    requestId?: string
  }
}

const TOKEN_GENERATION_PATHS: Record<TokenType, string> = {
  'Credit token': '/admin/transaction/token-generation',
  'Kct token': '/admin/transaction/kct-generation',
  'Clear tamper token': '/admin/transaction/clear-tamper-generation',
}

function readString(record: Record<string, unknown>, key: string) {
  const value = record[key]
  return typeof value === 'string' && value.trim() ? value : null
}

const KCT_TOKEN_KEYS = ["kct1", "kct2", "kct3"] as const;

function readTokenValue(record: Record<string, unknown>) {
  const kctTokens = KCT_TOKEN_KEYS.map((key) => readString(record, key)).filter(
    (value): value is string => value !== null,
  );
  if (kctTokens.length > 0) return kctTokens.join(" ");
  return readString(record, "token");
}

function getProviderFailureReason(record: Record<string, unknown>) {
  const providerText = readString(record, "token");
  if (providerText) {
    return `Token generation failed: ${providerText.replace(/(?<=\w)-(?=\w)/g, "")}`;
  }
  return "Token generation failed. The provider did not return a reason.";
}

function normalizeGeneratedToken(response: unknown, tokenType: TokenType, ): GeneratedToken {
  const record =
    response && typeof response === 'object'
      ? (response as Record<string, unknown>)
      : {};

  const code = readString(record, "code");
  if (record.success === false || (code !== null && code !== "SUCCESS")) {
    throw new Error(getProviderFailureReason(record));
  }

  return {
    tokenType,
    token: readTokenValue(record),
    message: readString(record, "message") ?? "Token generated successfully",
    timestamp: readString(record, "timestamp"),
    organisationName: readString(record, "organisationName"),
  };
}

type GenerateTokenVariables = {
  input: GenerateTokenInput
  idempotencyKey: string
}

function createIdempotencyKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

async function generateToken({ input, idempotencyKey }: GenerateTokenVariables) {
  const response = await apiRequest<unknown>(
    TOKEN_GENERATION_PATHS[input.tokenType],
    {
      method: 'POST',
      json: input,
      headers: { 'Idempotency-Key': idempotencyKey },
    },
  )
  return normalizeGeneratedToken(response, input.tokenType)
}

async function listTokenGenerationRequests(params: TokenGenerationListParams) {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  })
  if (params.search) query.set('search', params.search)
  if (params.tokenType) query.set('tokenType', params.tokenType)

  return apiRequest<TokenGenerationListResponse>(
    `/admin/transaction/token-generation-requests?${query.toString()}`,
  )
}

export const tokenGenerationKeys = {
  all: ['admin-token-generation'] as const,
  lists: () => ['admin-token-generation', 'list'] as const,
  list: (params: TokenGenerationListParams) =>
    ['admin-token-generation', 'list', params] as const,
}

export function tokenGenerationRequestsQueryOptions(params: TokenGenerationListParams) {
  return queryOptions({
    queryKey: tokenGenerationKeys.list(params),
    queryFn: () => listTokenGenerationRequests(params),
  })
}

export function useTokenGenerationRequests(params: TokenGenerationListParams) {
  return useQuery({
    ...tokenGenerationRequestsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useGenerateToken() {
  const queryClient = useQueryClient()
  const lastAttemptRef = useRef<{ payload: string; key: string } | null>(null)

  const mutation = useMutation({
    mutationFn: generateToken,
    onSuccess: async () => {
      lastAttemptRef.current = null
      await queryClient.invalidateQueries({
        queryKey: tokenGenerationKeys.lists(),
      })
    },
  })

  const { mutateAsync: runMutation } = mutation
  const mutateAsync = useCallback(
    (input: GenerateTokenInput) => {
      const payload = JSON.stringify(input)
      if (lastAttemptRef.current?.payload !== payload) {
        lastAttemptRef.current = { payload, key: createIdempotencyKey() }
      }
      return runMutation({ input, idempotencyKey: lastAttemptRef.current.key })
    },
    [runMutation],
  )

  return { ...mutation, mutateAsync }
}

export function getTokenGenerationError(error: unknown) {
  const payload =
    error instanceof ApiError
      ? (error.details as TokenGenerationErrorPayload | undefined)
      : undefined

  return {
    status: error instanceof ApiError ? error.status : undefined,
    code: payload?.error?.code,
    message:
      payload?.error?.message ??
      (error instanceof Error
        ? error.message
        : 'The token could not be generated.'),
    fields: payload?.error?.fields ?? {},
    requestId: payload?.error?.requestId,
  }
}