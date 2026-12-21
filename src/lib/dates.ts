/** Local calendar day as `YYYY-MM-DD`, for endpoints that take plain dates. */
export function toDateParam(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** First instant of the local day, as ISO, for endpoints that take timestamps. */
export function startOfDayIso(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).toISOString()
}

/** Last instant of the local day, as ISO, so the whole day is included. */
export function endOfDayIso(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).toISOString()
}

/** Reverse of `toDateParam`: a `YYYY-MM-DD` string as a local date. */
export function fromDateParam(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}
