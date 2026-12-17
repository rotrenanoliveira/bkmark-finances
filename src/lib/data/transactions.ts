import 'server-only'

import { and, count, desc, eq, ilike, inArray, isNull, or, type SQL, sql } from 'drizzle-orm'
import { cards, categories, db, transactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { fromCents } from '@/lib/money'
import { monthToPeriodKey, periodKeysBetween } from '@/lib/search-params'
import type {
  CategoryReportItem,
  Transaction,
  TransactionDateBounds,
  TransactionFilters,
} from '@/modules/finance/types'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const ISO_DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

function buildTransactionConditions(userId: string, filters: TransactionFilters): SQL[] {
  const conditions: SQL[] = [eq(transactions.userId, userId)]

  const validFromDate = filters.fromDate && ISO_DATE_RE.test(filters.fromDate) ? filters.fromDate : undefined
  const validToDate = filters.toDate && ISO_DATE_RE.test(filters.toDate) ? filters.toDate : undefined
  const validFrom = filters.fromMonth && ISO_MONTH_RE.test(filters.fromMonth) ? filters.fromMonth : undefined
  const validTo = filters.toMonth && ISO_MONTH_RE.test(filters.toMonth) ? filters.toMonth : undefined

  if (validFromDate || validToDate) {
    if (validFromDate) conditions.push(sql`${transactions.date} >= ${validFromDate}`)
    if (validToDate) conditions.push(sql`${transactions.date} <= ${validToDate}`)
  } else if (validFrom && validTo) {
    const periodKeys = periodKeysBetween(validFrom, validTo)
    if (periodKeys.length > 0) {
      conditions.push(inArray(transactions.periodKey, periodKeys))
    }
  } else if (validFrom) {
    conditions.push(sql`${transactions.date} >= ${`${validFrom}-01`}`)
  } else if (validTo) {
    conditions.push(sql`${transactions.date} < (${`${validTo}-01`}::date + interval '1 month')`)
  } else if (filters.month && (/^\d{4}-\d{2}$/.test(filters.month) || /^[A-Z]{3}_\d{4}$/.test(filters.month))) {
    conditions.push(eq(transactions.periodKey, monthToPeriodKey(filters.month)))
  } else if (filters.year && /^\d{4}$/.test(filters.year)) {
    conditions.push(sql`${transactions.date} >= ${`${filters.year}-01-01`}`)
    conditions.push(sql`${transactions.date} <= ${`${filters.year}-12-31`}`)
  }

  const validCategoryIds = (filters.categoryIds ?? []).filter((id) => UUID_RE.test(id))
  if (validCategoryIds.length > 0) {
    conditions.push(inArray(transactions.categoryId, validCategoryIds))
  } else if (filters.categoryId && UUID_RE.test(filters.categoryId)) {
    conditions.push(eq(transactions.categoryId, filters.categoryId))
  }

  if (filters.type) {
    conditions.push(eq(transactions.type, filters.type))
  }

  const rawCardIds = filters.cardIds ?? []
  if (rawCardIds.length > 0) {
    const includeAccount = rawCardIds.includes('account')
    const validCardIds = rawCardIds.filter((id) => UUID_RE.test(id))
    if (includeAccount && validCardIds.length > 0) {
      const cardCond = or(isNull(transactions.cardId), inArray(transactions.cardId, validCardIds))
      if (cardCond) conditions.push(cardCond)
    } else if (includeAccount) {
      conditions.push(isNull(transactions.cardId))
    } else if (validCardIds.length > 0) {
      conditions.push(inArray(transactions.cardId, validCardIds))
    }
  } else if (filters.cardId === 'account') {
    conditions.push(isNull(transactions.cardId))
  } else if (filters.cardId && UUID_RE.test(filters.cardId)) {
    conditions.push(eq(transactions.cardId, filters.cardId))
  }
  if (filters.search) {
    conditions.push(ilike(transactions.description, `%${filters.search}%`))
  }

  return conditions
}

export async function getTransactionCount(): Promise<number> {
  const user = await requireUser()
  const [row] = await db.select({ total: count() }).from(transactions).where(eq(transactions.userId, user.id))
  return row?.total ?? 0
}

export async function getTransactionDateBounds(): Promise<TransactionDateBounds> {
  const user = await requireUser()
  const [row] = await db
    .select({
      start: sql<string | null>`to_char(min(${transactions.date}), 'YYYY-MM-DD')`,
      end: sql<string | null>`to_char(max(${transactions.date}), 'YYYY-MM-DD')`,
    })
    .from(transactions)
    .where(eq(transactions.userId, user.id))

  return {
    start: normalizeBound(row?.start),
    end: normalizeBound(row?.end),
  }
}

function normalizeBound(value: string | null | undefined): string | null {
  if (!value) return null
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value).trim())
  return match?.[1] ?? null
}

const EXPORT_MAX_ROWS = 10_000

type TransactionRow = {
  id: string
  date: string | Date
  periodKey: string
  description: string
  valueCents: number
  type: 'income' | 'expense'
  categoryId: string
  categoryName: string
  categoryColor: string
  cardId: string | null
  cardName: string | null
}

function mapTransactionRows(rows: TransactionRow[]): Transaction[] {
  return rows.map((row) => ({
    id: row.id,
    date: String(row.date),
    periodKey: row.periodKey,
    description: row.description,
    value: fromCents(row.valueCents),
    type: row.type,
    category: row.categoryName,
    categoryColor: row.categoryColor,
    categoryId: row.categoryId,
    payment: row.cardName ?? 'Account',
    cardId: row.cardId,
  }))
}

function transactionSelect() {
  return {
    id: transactions.id,
    date: transactions.date,
    periodKey: transactions.periodKey,
    description: transactions.description,
    valueCents: transactions.valueCents,
    type: transactions.type,
    categoryId: transactions.categoryId,
    categoryName: categories.name,
    categoryColor: categories.color,
    cardId: transactions.cardId,
    cardName: cards.description,
  }
}

export async function getTransactions(
  filters: TransactionFilters = {},
): Promise<{ items: Transaction[]; total: number }> {
  const user = await requireUser()
  const page = Math.max(1, filters.page ?? 1)
  const pageSize = filters.pageSize ?? 20
  const offset = (page - 1) * pageSize

  const where = and(...buildTransactionConditions(user.id, filters))

  const [totalRow] = await db.select({ total: count() }).from(transactions).where(where)

  const rows = await db
    .select(transactionSelect())
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(cards, eq(transactions.cardId, cards.id))
    .where(where)
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(pageSize)
    .offset(offset)

  return {
    total: totalRow?.total ?? 0,
    items: mapTransactionRows(rows),
  }
}

export type TransactionsExportResult =
  | { ok: true; items: Transaction[]; total: number }
  | { ok: false; error: string; total: number }

/** Full filtered set for CSV export — no pagination. Caps at 10k rows. */
export async function listTransactionsForExport(filters: TransactionFilters = {}): Promise<TransactionsExportResult> {
  const user = await requireUser()
  const where = and(...buildTransactionConditions(user.id, filters))

  const [totalRow] = await db.select({ total: count() }).from(transactions).where(where)
  const total = totalRow?.total ?? 0

  if (total > EXPORT_MAX_ROWS) {
    return {
      ok: false,
      error: `Too many transactions to export (${total}). Narrow your filters and try again.`,
      total,
    }
  }

  const rows = await db
    .select(transactionSelect())
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .leftJoin(cards, eq(transactions.cardId, cards.id))
    .where(where)
    .orderBy(desc(transactions.date), desc(transactions.createdAt))

  return {
    ok: true,
    items: mapTransactionRows(rows),
    total,
  }
}

export async function getMonthlySummary(
  monthOrFilters: string | TransactionFilters,
): Promise<{ income: number; expenses: number }> {
  const user = await requireUser()
  const filters: TransactionFilters = typeof monthOrFilters === 'string' ? { month: monthOrFilters } : monthOrFilters
  const where = and(...buildTransactionConditions(user.id, filters))

  const rows = await db
    .select({
      type: transactions.type,
      total: sql<number>`coalesce(sum(${transactions.valueCents}), 0)::int`,
    })
    .from(transactions)
    .where(where)
    .groupBy(transactions.type)

  let income = 0
  let expenses = 0
  for (const row of rows) {
    if (row.type === 'income') income = fromCents(row.total)
    if (row.type === 'expense') expenses = fromCents(row.total)
  }
  return { income, expenses }
}

export async function getMonthlySeries(): Promise<{ month: string; income: number; expenses: number }[]> {
  const user = await requireUser()

  const rows = await db
    .select({
      monthStart: sql<string>`to_char(date_trunc('month', ${transactions.date}::timestamp), 'YYYY-MM')`,
      monthLabel: sql<string>`to_char(date_trunc('month', ${transactions.date}::timestamp), 'Mon')`,
      type: transactions.type,
      total: sql<number>`coalesce(sum(${transactions.valueCents}), 0)::int`,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        sql`${transactions.date} >= (date_trunc('month', current_date) - interval '11 months')::date`,
      ),
    )
    .groupBy(sql`date_trunc('month', ${transactions.date}::timestamp)`, transactions.type)
    .orderBy(sql`date_trunc('month', ${transactions.date}::timestamp)`)

  const map = new Map<string, { month: string; income: number; expenses: number }>()
  for (const row of rows) {
    const entry = map.get(row.monthStart) ?? { month: row.monthLabel, income: 0, expenses: 0 }
    if (row.type === 'income') entry.income = fromCents(row.total)
    if (row.type === 'expense') entry.expenses = fromCents(row.total)
    map.set(row.monthStart, entry)
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value)
}

export async function getExpensesByCategory(
  monthOrFilters?: string | TransactionFilters,
): Promise<{ name: string; value: number; color: string }[]> {
  const user = await requireUser()
  const baseFilters: TransactionFilters =
    typeof monthOrFilters === 'string' ? { month: monthOrFilters } : (monthOrFilters ?? {})

  if (baseFilters.type === 'income') return []

  const where = and(...buildTransactionConditions(user.id, { ...baseFilters, type: 'expense' }))

  const rows = await db
    .select({
      name: categories.name,
      color: categories.color,
      total: sql<number>`coalesce(sum(${transactions.valueCents}), 0)::int`,
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(where)
    .groupBy(categories.name, categories.color)
    .orderBy(sql`sum(${transactions.valueCents}) desc`)

  return rows.map((row) => ({
    name: row.name,
    value: fromCents(row.total),
    color: row.color,
  }))
}

export async function getCategoryReport(filters: TransactionFilters = {}): Promise<CategoryReportItem[]> {
  const user = await requireUser()

  if (filters.type === 'income') return []

  const where = and(...buildTransactionConditions(user.id, { ...filters, type: 'expense' }))

  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      color: categories.color,
      total: sql<number>`coalesce(sum(${transactions.valueCents}), 0)::int`,
      transactionCount: count(transactions.id),
    })
    .from(transactions)
    .innerJoin(categories, eq(transactions.categoryId, categories.id))
    .where(where)
    .groupBy(categories.id, categories.name, categories.color)
    .orderBy(sql`sum(${transactions.valueCents}) desc`)

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    value: fromCents(row.total),
    transactionCount: Number(row.transactionCount),
  }))
}

export async function getSpendingByPaymentMethod(
  monthOrFilters?: string | TransactionFilters,
): Promise<{ name: string; value: number }[]> {
  const user = await requireUser()
  const baseFilters: TransactionFilters =
    typeof monthOrFilters === 'string' ? { month: monthOrFilters } : (monthOrFilters ?? {})

  if (baseFilters.type === 'income') return []

  const where = and(...buildTransactionConditions(user.id, { ...baseFilters, type: 'expense' }))

  const rows = await db
    .select({
      name: sql<string>`coalesce(${cards.description}, 'Account')`,
      total: sql<number>`coalesce(sum(${transactions.valueCents}), 0)::int`,
    })
    .from(transactions)
    .leftJoin(cards, eq(transactions.cardId, cards.id))
    .where(where)
    .groupBy(sql`coalesce(${cards.description}, 'Account')`)
    .orderBy(sql`sum(${transactions.valueCents}) desc`)

  return rows.map((row) => ({
    name: row.name,
    value: fromCents(row.total),
  }))
}
