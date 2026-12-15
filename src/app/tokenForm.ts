import type { GenerateTokenInput, TokenType } from "../features/admin-meters/adminTokenQueries"

export type TokenTextField =
  | 'meterNumber'
  | 'krn1'
  | 'krn2'
  | 'initialSgc'
  | 'newSgc'
  | 'initialTariffIndex'
  | 'newTariffIndex'
  | 'unit'
  | 'reason'

export type KctTokenCount = '2' | '3'

export type TokenFormField = 'tokenType' | TokenTextField | 'kctTokenCount'

export type TokenFormValues = {
  tokenType: TokenType | ''
  kctTokenCount: KctTokenCount
} & Record<TokenTextField, string>

export type TokenFieldErrors = Partial<Record<TokenFormField, string>>

export type TokenInputKind = 'krn' | 'integer' | 'decimal'

export type TokenTextFieldConfig = {
  field: TokenTextField
  label: string
  kind: TokenInputKind
  wide?: boolean
}

export type TokenFormConfig = {
  fields: TokenTextFieldConfig[]
  showKctTokenCount: boolean
}

export const TOKEN_TYPE_OPTIONS: ReadonlyArray<{
  value: TokenType
  label: string
}> = [
  { value: 'Credit token', label: 'Credit Token' },
  { value: 'Clear tamper token', label: 'Clear Tamper Token' },
  { value: 'Kct token', label: 'Key Change Token' },
]

export const KRN_OPTIONS: readonly string[] = ['STS6', 'STS']

export const CLEAR_TAMPER_SBC = 5

export const KCT_ALLOW_KRN = true

export const KCT_TOKEN_COUNT_OPTIONS: ReadonlyArray<{
  value: KctTokenCount
  label: string
}> = [
  { value: '3', label: '3 tokens' },
  { value: '2', label: '2 tokens' },
]

export const INITIAL_TOKEN_FORM: TokenFormValues = {
  tokenType: '',
  meterNumber: '',
  krn1: '',
  krn2: '',
  initialSgc: '',
  newSgc: '',
  initialTariffIndex: '',
  newTariffIndex: '',
  unit: '',
  reason: '',
  kctTokenCount: '3',
}

const TOKEN_FORM_CONFIG: Record<TokenType, TokenFormConfig> = {
  'Credit token': {
    fields: [
      { field: 'krn1', label: 'KRN 1', kind: 'krn' },
      { field: 'krn2', label: 'KRN 2', kind: 'krn' },
      { field: 'initialSgc', label: 'Initial SGC', kind: 'integer' },
      { field: 'newSgc', label: 'New SGC', kind: 'integer' },
      { field: 'initialTariffIndex', label: 'Initial Tariff Index', kind: 'integer' },
      { field: 'newTariffIndex', label: 'New Tariff Index', kind: 'integer' },
      { field: 'unit', label: 'Unit', kind: 'decimal', wide: true },
    ],
    showKctTokenCount: false,
  },
  'Kct token': {
    fields: [
      { field: 'krn1', label: 'KRN 1', kind: 'krn' },
      { field: 'krn2', label: 'KRN 2', kind: 'krn' },
      { field: 'initialSgc', label: 'Initial SGC', kind: 'integer' },
      { field: 'newSgc', label: 'New SGC', kind: 'integer' },
      { field: 'initialTariffIndex', label: 'Initial Tariff Index', kind: 'integer' },
      { field: 'newTariffIndex', label: 'New Tariff Index', kind: 'integer' },
    ],
    showKctTokenCount: true,
  },
  'Clear tamper token': {
    fields: [
      { field: 'krn1', label: 'KRN', kind: 'krn' },
      { field: 'initialSgc', label: 'SGC', kind: 'integer' },
      { field: 'initialTariffIndex', label: 'Tariff Index', kind: 'integer' },
      { field: 'unit', label: 'Unit', kind: 'decimal', wide: true },
    ],
    showKctTokenCount: false,
  },
}

const API_FIELD_MAP: Record<TokenType, Readonly<Record<string, TokenFormField>>> = {
  'Credit token': {
    meterNo: 'meterNumber',
    meterType1: 'krn1',
    meterType: 'krn2',
    oldSgc: 'initialSgc',
    sgc: 'newSgc',
    oldTi: 'initialTariffIndex',
    ti: 'newTariffIndex',
    amount: 'unit',
    reason: 'reason',
  },
  'Kct token': {
    meterNo: 'meterNumber',
    meterType: 'krn1',
    tometerType: 'krn2',
    sgc: 'initialSgc',
    tosgc: 'newSgc',
    ti: 'initialTariffIndex',
    toti: 'newTariffIndex',
    allow: 'kctTokenCount',
    reason: 'reason',
  },
  'Clear tamper token': {
    meterNo: 'meterNumber',
    meterType: 'krn1',
    sgc: 'initialSgc',
    ti: 'initialTariffIndex',
    amount: 'unit',
    reason: 'reason',
  },
}

const INTEGER_PATTERN = /^\d+$/
const DECIMAL_PATTERN = /^\d+(\.\d+)?$/

export function getTokenFormConfig(tokenType: TokenType): TokenFormConfig {
  return TOKEN_FORM_CONFIG[tokenType]
}

export function mapApiFieldErrors(
  tokenType: TokenType | '',
  errors: Record<string, string>,
): TokenFieldErrors {
  const mapped: TokenFieldErrors = {}
  if (errors.tokenType) mapped.tokenType = errors.tokenType
  if (!tokenType) return mapped

  const fieldMap = API_FIELD_MAP[tokenType]
  for (const [apiField, message] of Object.entries(errors)) {
    const formField = fieldMap[apiField]
    if (formField) mapped[formField] = message
  }
  return mapped
}

export function apiFieldsFor(
  tokenType: TokenType | '',
  field: TokenFormField,
): string[] {
  if (field === 'tokenType') return ['tokenType']
  if (!tokenType) return []
  return Object.entries(API_FIELD_MAP[tokenType])
    .filter(([, formField]) => formField === field)
    .map(([apiField]) => apiField)
}

function validateTextField(
  config: TokenTextFieldConfig,
  rawValue: string,
): string | undefined {
  const value = rawValue.trim()
  if (config.kind === 'krn') {
    return KRN_OPTIONS.includes(value) ? undefined : `Select ${config.label}.`
  }
  if (!value) return `Enter ${config.label}.`
  if (config.kind === 'integer' && !INTEGER_PATTERN.test(value)) {
    return `${config.label} must be a whole number.`
  }
  if (
    config.kind === 'decimal' &&
    (!DECIMAL_PATTERN.test(value) || Number(value) <= 0)
  ) {
    return `${config.label} must be a number greater than 0.`
  }
  return undefined
}

export function validateTokenForm(values: TokenFormValues): TokenFieldErrors {
  const errors: TokenFieldErrors = {}
  const meterNumber = values.meterNumber.trim()

  if (!values.tokenType) errors.tokenType = 'Select a token type.'
  if (!meterNumber) {
    errors.meterNumber = 'Enter the meter number.'
  } else if (!INTEGER_PATTERN.test(meterNumber)) {
    errors.meterNumber = 'Meter number must contain digits only.'
  }
  if (!values.reason.trim()) errors.reason = 'Enter a reason.'
  if (!values.tokenType) return errors

  for (const config of TOKEN_FORM_CONFIG[values.tokenType].fields) {
    const error = validateTextField(config, values[config.field])
    if (error) errors[config.field] = error
  }
  return errors
}

const toInteger = (value: string) => Number.parseInt(value.trim(), 10)
const toDecimal = (value: string) => Number(value.trim())

export function buildGenerateTokenInput(
  values: TokenFormValues,
): GenerateTokenInput | null {
  const meterNo = values.meterNumber.trim()
  const reason = values.reason.trim()

  switch (values.tokenType) {
    case 'Credit token':
      return {
        tokenType: 'Credit token',
        meterNo,
        meterType1: values.krn1,
        meterType: values.krn2,
        oldSgc: toInteger(values.initialSgc),
        sgc: toInteger(values.newSgc),
        oldTi: toInteger(values.initialTariffIndex),
        ti: toInteger(values.newTariffIndex),
        amount: toDecimal(values.unit),
        reason,
      }
    case 'Kct token':
      return {
        tokenType: 'Kct token',
        meterType: values.krn1,
        tometerType: values.krn2,
        meterNo,
        sgc: toInteger(values.initialSgc),
        tosgc: toInteger(values.newSgc),
        ti: toInteger(values.initialTariffIndex),
        toti: toInteger(values.newTariffIndex),
        allow: values.kctTokenCount === '3',
        allowkrn: KCT_ALLOW_KRN,
        reason,
      }
    case 'Clear tamper token':
      return {
        tokenType: 'Clear tamper token',
        meterType: values.krn1,
        meterNo,
        sgc: toInteger(values.initialSgc),
        sbc: CLEAR_TAMPER_SBC,
        ti: toInteger(values.initialTariffIndex),
        amount: toDecimal(values.unit),
        reason,
      }
    default:
      return null
  }
}

export function groupFieldRows(
  fields: TokenTextFieldConfig[],
): TokenTextFieldConfig[][] {
  const rows: TokenTextFieldConfig[][] = []
  let pending: TokenTextFieldConfig[] = []

  for (const field of fields) {
    if (field.wide) {
      if (pending.length) rows.push(pending)
      rows.push([field])
      pending = []
      continue
    }
    pending.push(field)
    if (pending.length === 2) {
      rows.push(pending)
      pending = []
    }
  }
  if (pending.length) rows.push(pending)
  return rows
}