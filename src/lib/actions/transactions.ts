'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { cards, categories, db, transactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { exportFilename, transactionsToCsv } from '@/lib/csv/transactions-csv'
import { getBillWindowForMonth, getCurrentBillMonth } from '@/lib/data'
import { toCents } from '@/lib/money'
import { previousMonth, resolveCardBill } from '@/lib/search-params'
import { type ActionResult, fail, ok, parseOrFail, uuidSchema } from '@/lib/validation/common'
import { transactionInputSchema } from '@/lib/validation/finance'
import { financeService } from '@/modules/finance/finance-service'
import type {
  CardBillSeriesPoint,
  CategoryReportItem,
  Transaction,
  TransactionFilters,
  TransactionSummary,
} from '@/modules/finance/types'

const ISO_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

const filteredTransactionsInputSchema = z.object({
  year: z.string().optional(),
  month: z.string().optional(),
  type: z.enum(['income', 'expense']).optional(),
  categoryIds: z.array(z.string()).optional(),
  cardIds: z.array(z.string()).optional(),
  search: z.string().optional(),
  page: z.number().int().min(1).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
})

export type FilteredTransactionsResult = {
  items: Transaction[]
  total: number
  summary: TransactionSummary
  previousSummary: TransactionSummary | null
}

async function assertOwnedCategory(userId: string, categoryId: string) {
  const row = await db.query.categories.findFirst({
    where: and(eq(categories.id, categoryId), eq(categories.userId, userId)),
  })
  return row ?? null
}

async function assertOwnedCard(userId: string, cardId: string | null | undefined) {
  if (!cardId) return true
  const row = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  })
  return Boolean(row)
}

function revalidateFinance() {
  revalidatePath('/', 'layout')
  revalidatePath('/')
  revalidatePath('/transactions')
  revalidatePath('/cards')
  revalidatePath('/cards', 'layout')
}

export async function createTransaction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(transactionInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const category = await assertOwnedCategory(user.id, parsed.data.categoryId)
  if (!category) return fail('Category not found')
  if (category.type !== parsed.data.type) return fail('Category type must match transaction type')
  if (!(await assertOwnedCard(user.id, parsed.data.cardId))) return fail('Card not found')

  const [row] = await db
    .insert(transactions)
    .values({
      userId: user.id,
      date: parsed.data.date,
      description: parsed.data.description,
      valueCents: toCents(parsed.data.value),
      type: parsed.data.type,
      categoryId: parsed.data.categoryId,
      cardId: parsed.data.cardId ?? null,
    })
    .returning({ id: transactions.id })

  revalidateFinance()
  return ok({ id: row!.id })
}

export async function updateTransaction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(transactionInputSchema.extend({ id: uuidSchema }), {
    ...(typeof input === 'object' && input ? input : {}),
  })
  if (!parsed.success) return fail(parsed.error)
  if (!parsed.data.id) return fail('Missing transaction id')

  const existing = await db.query.transactions.findFirst({
    where: and(eq(transactions.id, parsed.data.id), eq(transactions.userId, user.id)),
  })
  if (!existing) return fail('Transaction not found')

  const category = await assertOwnedCategory(user.id, parsed.data.categoryId)
  if (!category) return fail('Category not found')
  if (category.type !== parsed.data.type) return fail('Category type must match transaction type')
  if (!(await assertOwnedCard(user.id, parsed.data.cardId))) return fail('Card not found')

  await db
    .update(transactions)
    .set({
      date: parsed.data.date,
      description: parsed.data.description,
      valueCents: toCents(parsed.data.value),
      type: parsed.data.type,
      categoryId: parsed.data.categoryId,
      cardId: parsed.data.cardId ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(transactions.id, parsed.data.id), eq(transactions.userId, user.id)))

  revalidateFinance()
  return ok({ id: parsed.data.id })
}

export async function deleteTransaction(idInput: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(uuidSchema, idInput)
  if (!parsed.success) return fail(parsed.error)

  const deleted = await db
    .delete(transactions)
    .where(and(eq(transactions.id, parsed.data), eq(transactions.userId, user.id)))
    .returning({ id: transactions.id })

  if (!deleted.length) return fail('Transaction not found')
  revalidateFinance()
  return ok(undefined)
}

export async function getFilteredTransactions(input: unknown): Promise<ActionResult<FilteredTransactionsResult>> {
  const parsed = parseOrFail(filteredTransactionsInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const summaryFilters: TransactionFilters = {
    year: parsed.data.year || undefined,
    month: parsed.data.month || undefined,
    type: parsed.data.type,
    categoryIds: parsed.data.categoryIds?.length ? parsed.data.categoryIds : undefined,
    cardIds: parsed.data.cardIds?.length ? parsed.data.cardIds : undefined,
    search: parsed.data.search || undefined,
  }

  const prevMonth =
    summaryFilters.month && ISO_MONTH_RE.test(summaryFilters.month) ? previousMonth(summaryFilters.month) : null

  const [txPage, summary, previousSummary] = await Promise.all([
    financeService.listTransactions({
      ...summaryFilters,
      page: parsed.data.page ?? 1,
      pageSize: parsed.data.pageSize ?? 25,
    }),
    financeService.monthlySummary(summaryFilters),
    prevMonth
      ? financeService.monthlySummary({ ...summaryFilters, year: undefined, month: prevMonth })
      : Promise.resolve(null),
  ])

  return ok({
    items: txPage.items,
    total: txPage.total,
    summary,
    previousSummary,
  })
}

const exportTransactionsInputSchema = filteredTransactionsInputSchema.omit({ page: true, pageSize: true })

export async function exportTransactionsCsv(
  input: unknown,
): Promise<ActionResult<{ csv: string; filename: string }>> {
  const parsed = parseOrFail(exportTransactionsInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const filters: TransactionFilters = {
    year: parsed.data.year || undefined,
    month: parsed.data.month || undefined,
    type: parsed.data.type,
    categoryIds: parsed.data.categoryIds?.length ? parsed.data.categoryIds : undefined,
    cardIds: parsed.data.cardIds?.length ? parsed.data.cardIds : undefined,
    search: parsed.data.search || undefined,
  }

  const result = await financeService.listTransactionsForExport(filters)
  if (!result.ok) return fail(result.error)

  return ok({
    csv: transactionsToCsv(result.items),
    filename: exportFilename('transactions'),
  })
}

const filteredCardDetailInputSchema = z.object({
  cardId: uuidSchema,
  bill: z.string().optional(),
  search: z.string().optional(),
  categoryIds: z.array(z.string()).optional(),
  page: z.number().int().min(1).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
})

const exportCardTransactionsInputSchema = filteredCardDetailInputSchema.omit({ page: true, pageSize: true })

export async function exportCardTransactionsCsv(
  input: unknown,
): Promise<ActionResult<{ csv: string; filename: string }>> {
  const parsed = parseOrFail(exportCardTransactionsInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const card = await financeService.getCard(parsed.data.cardId)
  if (!card) return fail('Card not found')

  const currentBill = getCurrentBillMonth(card.closing, card.due)
  const activeBill = resolveCardBill(parsed.data.bill, currentBill)
  const billWindow = activeBill !== 'all' ? getBillWindowForMonth(card.closing, card.due, activeBill) : null

  const filters: TransactionFilters = {
    cardId: card.id,
    fromDate: billWindow?.startDate,
    toDate: billWindow?.endDate,
    categoryIds: parsed.data.categoryIds?.length ? parsed.data.categoryIds : undefined,
    search: parsed.data.search || undefined,
  }

  const result = await financeService.listTransactionsForExport(filters)
  if (!result.ok) return fail(result.error)

  return ok({
    csv: transactionsToCsv(result.items),
    filename: exportFilename(`card-${card.name}`),
  })
}

export type FilteredCardDetailResult = {
  items: Transaction[]
  total: number
  summary: TransactionSummary
  previousSummary: TransactionSummary | null
  billSeries: CardBillSeriesPoint[]
  topCategories: CategoryReportItem[]
}

export async function getFilteredCardDetail(input: unknown): Promise<ActionResult<FilteredCardDetailResult>> {
  const parsed = parseOrFail(filteredCardDetailInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const card = await financeService.getCard(parsed.data.cardId)
  if (!card) return fail('Card not found')

  const currentBill = getCurrentBillMonth(card.closing, card.due)
  const activeBill = resolveCardBill(parsed.data.bill, currentBill)
  const billWindow = activeBill !== 'all' ? getBillWindowForMonth(card.closing, card.due, activeBill) : null
  const prevBillWindow =
    activeBill !== 'all' ? getBillWindowForMonth(card.closing, card.due, previousMonth(activeBill)) : null

  const categoryIds = parsed.data.categoryIds?.length ? parsed.data.categoryIds : undefined
  const search = parsed.data.search || undefined

  const baseFilters: TransactionFilters = {
    cardId: card.id,
    fromDate: billWindow?.startDate,
    toDate: billWindow?.endDate,
    categoryIds,
    search,
  }

  const [txPage, summary, previousSummary, billSeries, topCategories] = await Promise.all([
    financeService.listTransactions({
      ...baseFilters,
      page: parsed.data.page ?? 1,
      pageSize: parsed.data.pageSize ?? 25,
    }),
    financeService.monthlySummary(baseFilters),
    prevBillWindow
      ? financeService.monthlySummary({
          cardId: card.id,
          fromDate: prevBillWindow.startDate,
          toDate: prevBillWindow.endDate,
          categoryIds,
          search,
        })
      : Promise.resolve(null),
    financeService.cardBillSeries(card.id, {
      categoryIds,
      search,
      endBillMonth: activeBill !== 'all' && activeBill > currentBill ? activeBill : currentBill,
    }),
    financeService.categoryReport(baseFilters),
  ])

  return ok({
    items: txPage.items,
    total: txPage.total,
    summary,
    previousSummary,
    billSeries,
    topCategories,
  })
}
