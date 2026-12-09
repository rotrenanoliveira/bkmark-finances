import {
  createSearchParamsCache,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server'

export const TRANSACTION_TYPES = ['income', 'expense'] as const

export const dashboardParsers = {
  month: parseAsString,
  type: parseAsStringLiteral(TRANSACTION_TYPES),
}

export const dashboardSearchParamsCache = createSearchParamsCache(dashboardParsers)

export const transactionsParsers = {
  ...dashboardParsers,
  year: parseAsString,
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
}

export const transactionsSearchParamsCache = createSearchParamsCache(transactionsParsers)

export const vaultsParsers = {
  archived: parseAsBoolean.withDefault(false),
}

export const vaultsSearchParamsCache = createSearchParamsCache(vaultsParsers)

export const vaultDetailParsers = {
  month: parseAsString,
  page: parseAsInteger.withDefault(1),
}

export const vaultDetailSearchParamsCache = createSearchParamsCache(vaultDetailParsers)

export const categoryReportParsers = {
  from: parseAsString,
  to: parseAsString,
}

export const categoryReportSearchParamsCache = createSearchParamsCache(categoryReportParsers)

export const cardDetailParsers = {
  bill: parseAsString,
  q: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
}

export const cardDetailSearchParamsCache = createSearchParamsCache(cardDetailParsers)

export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

export function resolveMonth(month: string | null | undefined): string {
  if (month && /^\d{4}-\d{2}$/.test(month)) return month
  return currentMonth()
}

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const

export function monthToPeriodKey(month: string): string {
  if (/^[A-Z]{3}_\d{4}$/.test(month)) return month
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return month
  const [, year, monthStr] = match
  const monthIndex = Number(monthStr) - 1
  const abbr = MONTH_NAMES[monthIndex]
  return abbr ? `${abbr}_${year}` : month
}

export function getRecentMonths(count = 6, includeMonth?: string): string[] {
  const list = Array.from({ length: count }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - index)
    return date.toISOString().slice(0, 7)
  })
  if (includeMonth && /^\d{4}-\d{2}$/.test(includeMonth) && !list.includes(includeMonth)) {
    list.push(includeMonth)
    list.sort((a, b) => b.localeCompare(a))
  }
  return list
}

const YEAR_RE = /^\d{4}$/
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** Empty string means no year filter (all of the user's data). */
export function resolveTransactionYear(year: string | null | undefined): string {
  return year && YEAR_RE.test(year) ? year : ''
}

/** Empty string means no month filter. A month outside the selected year is ignored. */
export function resolveTransactionMonth(month: string | null | undefined, year?: string | null): string {
  if (!month || !MONTH_RE.test(month)) return ''
  if (year && YEAR_RE.test(year) && !month.startsWith(`${year}-`)) return ''
  return month
}

function yearNumber(value: string | null | undefined): number | null {
  const match = /^(\d{4})/.exec(value ?? '')
  if (!match) return null
  const year = Number(match[1])
  return Number.isInteger(year) ? year : null
}

function monthKey(value: string | null | undefined): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(value ?? '')
  if (!match || !MONTH_RE.test(`${match[1]}-${match[2]}`)) return null
  return `${match[1]}-${match[2]}`
}

export function previousMonth(month: string): string {
  const [yearStr, monthStr] = month.split('-')
  let year = Number(yearStr)
  let monthIndex = Number(monthStr) - 1
  if (monthIndex < 1) {
    monthIndex = 12
    year -= 1
  }
  return `${year}-${String(monthIndex).padStart(2, '0')}`
}

/** Calendar years from the latest transaction date back to the earliest, inclusive. */
export function yearsBetween(start: string | null | undefined, end: string | null | undefined): string[] {
  const startYear = yearNumber(start)
  const endYear = yearNumber(end)
  if (startYear == null || endYear == null || endYear < startYear) return []
  const years: string[] = []
  for (let year = endYear; year >= startYear; year -= 1) years.push(String(year))
  return years
}

/**
 * Months from the latest transaction month back to the earliest, inclusive.
 * When `year` is set, the span is clipped to that calendar year.
 */
export function monthsBetween(
  start: string | null | undefined,
  end: string | null | undefined,
  year?: string | null,
): string[] {
  const startMonth = monthKey(start)
  const endMonth = monthKey(end)
  if (!startMonth || !endMonth || endMonth < startMonth) return []

  let from = startMonth
  let to = endMonth
  if (year && YEAR_RE.test(year)) {
    const yearStart = `${year}-01`
    const yearEnd = `${year}-12`
    if (from < yearStart) from = yearStart
    if (to > yearEnd) to = yearEnd
    if (from > to) return []
  }

  const months: string[] = []
  let cursor = to
  while (cursor >= from) {
    months.push(cursor)
    const next = previousMonth(cursor)
    if (next >= cursor) break
    cursor = next
  }
  return months
}

export function resolveCardBill(bill: string | null | undefined, defaultBill: string): string {
  if (bill === 'all') return 'all'
  if (bill && MONTH_RE.test(bill)) return bill
  return defaultBill
}

/** Enumerates bill months (`YYYY-MM`) from `endBill` back to `startBill`, inclusive, descending. */
export function billMonthsBetween(startBill: string, endBill: string): string[] {
  if (!MONTH_RE.test(startBill) || !MONTH_RE.test(endBill)) return []
  const [from, to] = startBill <= endBill ? [startBill, endBill] : [endBill, startBill]
  const list: string[] = []
  let cursor = to
  while (cursor >= from) {
    list.push(cursor)
    const next = previousMonth(cursor)
    if (next >= cursor) break
    cursor = next
  }
  return list
}

/**
 * Enumerates every `periodKey` (e.g. `SEP_2025`) between `fromMonth` and `toMonth` (`YYYY-MM`), inclusive.
 * Automatically swaps bounds if `fromMonth > toMonth`.
 */
export function periodKeysBetween(fromMonth: string, toMonth: string): string[] {
  const start = monthKey(fromMonth)
  const end = monthKey(toMonth)
  if (!start || !end) return []
  const [from, to] = start <= end ? [start, end] : [end, start]

  const keys: string[] = []
  let cursor = to
  while (cursor >= from) {
    keys.push(monthToPeriodKey(cursor))
    const next = previousMonth(cursor)
    if (next >= cursor) break
    cursor = next
  }
  return keys
}
