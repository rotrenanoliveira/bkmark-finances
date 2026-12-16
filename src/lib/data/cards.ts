import 'server-only'

import { and, eq, ilike, inArray, sql } from 'drizzle-orm'
import { cards, db, transactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { fromCents } from '@/lib/money'
import { previousMonth } from '@/lib/search-params'
import type { CardBillSeriesPoint, CardBillWindow, CardListItem, TransactionDateBounds } from '@/modules/finance/types'

const CARD_COLORS = ['card-plum', 'card-green'] as const
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** Net bill total: expenses add, income (refunds/credits) subtract. */
const cardBillTotalExpr = sql<number>`
  coalesce(sum(case
    when ${transactions.type} = 'expense' then ${transactions.valueCents}
    when ${transactions.type} = 'income' then -${transactions.valueCents}
    else 0
  end), 0)::int
`

function signedBillCents(type: string, valueCents: number): number {
  if (type === 'expense') return valueCents
  if (type === 'income') return -valueCents
  return 0
}

function lastFourFromId(id: string): string {
  return id.replace(/-/g, '').slice(-4).toUpperCase()
}

function clampDay(day: number, year: number, monthIndex: number): number {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  return Math.min(Math.min(day, 31), lastDay)
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatBillLabel(billMonth: string): string {
  return new Date(`${billMonth}-02T12:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
  })
}

/** Bill cycle: purchases after closing day belong to the next bill. Days 29–31 clamp to month length. */
export function getCurrentBillWindow(closingDay: number, dueDay: number, ref = new Date()) {
  const year = ref.getFullYear()
  const month = ref.getMonth()
  const day = ref.getDate()
  const closingThisMonth = clampDay(closingDay, year, month)

  let periodStart: Date
  let periodEnd: Date
  let dueDate: Date

  if (day > closingThisMonth) {
    periodStart = new Date(year, month, closingThisMonth + 1)
    const nextClosing = clampDay(closingDay, year, month + 1)
    periodEnd = new Date(year, month + 1, nextClosing)
    dueDate = new Date(year, month + 1, clampDay(dueDay, year, month + 1))
  } else {
    const prevClosing = clampDay(closingDay, year, month - 1)
    periodStart = new Date(year, month - 1, prevClosing + 1)
    periodEnd = new Date(year, month, closingThisMonth)
    dueDate = new Date(year, month, clampDay(dueDay, year, month))
  }

  return { periodStart, periodEnd, dueDate }
}

/** Returns the `YYYY-MM` identifier of the card's current open bill. */
export function getCurrentBillMonth(closingDay: number, dueDay: number, ref = new Date()): string {
  const { periodEnd } = getCurrentBillWindow(closingDay, dueDay, ref)
  return `${periodEnd.getFullYear()}-${String(periodEnd.getMonth() + 1).padStart(2, '0')}`
}

/** Computes the exact inclusive date window for a specific `YYYY-MM` bill cycle. */
export function getBillWindowForMonth(closingDay: number, dueDay: number, billMonth: string): CardBillWindow {
  const [yearStr, monthStr] = billMonth.split('-')
  const year = Number(yearStr)
  const monthIndex = Number(monthStr) - 1
  const closingThisMonth = clampDay(closingDay, year, monthIndex)
  const prevClosing = clampDay(closingDay, year, monthIndex - 1)

  const periodStart = new Date(year, monthIndex - 1, prevClosing + 1)
  const periodEnd = new Date(year, monthIndex, closingThisMonth)
  const dueDate = new Date(year, monthIndex, clampDay(dueDay, year, monthIndex))

  return {
    billMonth,
    startDate: formatIsoDate(periodStart),
    endDate: formatIsoDate(periodEnd),
    dueDate: formatIsoDate(dueDate),
  }
}

/** Maps a transaction date (`YYYY-MM-DD`) to the `YYYY-MM` bill cycle it belongs to. */
export function getBillMonthForDate(closingDay: number, dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
  if (!match) return dateStr.slice(0, 7)
  let year = Number(match[1])
  let monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const closingThisMonth = clampDay(closingDay, year, monthIndex)
  if (day > closingThisMonth) {
    monthIndex += 1
    if (monthIndex > 11) {
      monthIndex = 0
      year += 1
    }
  }
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`
}

export async function getCards(): Promise<CardListItem[]> {
  const user = await requireUser()
  const rows = await db.select().from(cards).where(eq(cards.userId, user.id)).orderBy(cards.createdAt)

  const totals = await db
    .select({
      cardId: transactions.cardId,
      total: cardBillTotalExpr,
    })
    .from(transactions)
    .where(eq(transactions.userId, user.id))
    .groupBy(transactions.cardId)

  const totalByCard = new Map(
    totals.filter((t): t is { cardId: string; total: number } => Boolean(t.cardId)).map((t) => [t.cardId, t.total]),
  )

  return rows.map((card, index) => ({
    id: card.id,
    name: card.description,
    closing: card.closingDay,
    due: card.dueDay,
    total: fromCents(totalByCard.get(card.id) ?? 0),
    color: CARD_COLORS[index % CARD_COLORS.length]!,
    lastFour: lastFourFromId(card.id),
  }))
}

export async function getUpcomingCardBills(): Promise<CardListItem[]> {
  const user = await requireUser()
  const rows = await db.select().from(cards).where(eq(cards.userId, user.id)).orderBy(cards.createdAt)
  const now = new Date()
  const result: CardListItem[] = []

  for (let index = 0; index < rows.length; index++) {
    const card = rows[index]!
    const { periodStart, periodEnd } = getCurrentBillWindow(card.closingDay, card.dueDay, now)
    const start = periodStart.toISOString().slice(0, 10)
    const end = periodEnd.toISOString().slice(0, 10)

    const [agg] = await db
      .select({
        total: cardBillTotalExpr,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, user.id),
          eq(transactions.cardId, card.id),
          sql`${transactions.date} >= ${start}`,
          sql`${transactions.date} <= ${end}`,
        ),
      )

    result.push({
      id: card.id,
      name: card.description,
      closing: card.closingDay,
      due: card.dueDay,
      total: fromCents(agg?.total ?? 0),
      color: CARD_COLORS[index % CARD_COLORS.length]!,
      lastFour: lastFourFromId(card.id),
    })
  }

  return result
}

export async function getCardById(id: string): Promise<CardListItem | null> {
  if (!UUID_RE.test(id)) return null
  const user = await requireUser()
  const rows = await db.select().from(cards).where(eq(cards.userId, user.id)).orderBy(cards.createdAt)
  const index = rows.findIndex((row) => row.id === id)
  if (index === -1) return null

  const card = rows[index]
  if (!card) return null
  const { periodStart, periodEnd } = getCurrentBillWindow(card.closingDay, card.dueDay)
  const start = formatIsoDate(periodStart)
  const end = formatIsoDate(periodEnd)

  const [agg] = await db
    .select({
      total: cardBillTotalExpr,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        eq(transactions.cardId, card.id),
        sql`${transactions.date} >= ${start}`,
        sql`${transactions.date} <= ${end}`,
      ),
    )

  return {
    id: card.id,
    name: card.description,
    closing: card.closingDay,
    due: card.dueDay,
    total: fromCents(agg?.total ?? 0),
    color: CARD_COLORS[index % CARD_COLORS.length] ?? 'card-plum',
    lastFour: lastFourFromId(card.id),
  }
}

export async function getCardDateBounds(cardId: string): Promise<TransactionDateBounds> {
  if (!UUID_RE.test(cardId)) return { start: null, end: null }
  const user = await requireUser()
  const [row] = await db
    .select({
      start: sql<string | null>`to_char(min(${transactions.date}), 'YYYY-MM-DD')`,
      end: sql<string | null>`to_char(max(${transactions.date}), 'YYYY-MM-DD')`,
    })
    .from(transactions)
    .where(and(eq(transactions.userId, user.id), eq(transactions.cardId, cardId)))

  const normalize = (value: string | null | undefined): string | null => {
    if (!value) return null
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value).trim())
    return match?.[1] ?? null
  }

  return {
    start: normalize(row?.start),
    end: normalize(row?.end),
  }
}

export async function getCardBillSeries(
  cardId: string,
  options?: {
    categoryIds?: string[]
    search?: string
    endBillMonth?: string
    count?: number
  },
): Promise<CardBillSeriesPoint[]> {
  if (!UUID_RE.test(cardId)) return []
  const user = await requireUser()

  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, user.id)),
  })
  if (!card) return []

  const count = Math.max(1, Math.min(24, options?.count ?? 12))
  const currentBill = getCurrentBillMonth(card.closingDay, card.dueDay)
  const anchorBill =
    options?.endBillMonth && ISO_MONTH_RE.test(options.endBillMonth) ? options.endBillMonth : currentBill

  const billMonths: string[] = []
  let cursor = anchorBill
  for (let i = 0; i < count; i++) {
    billMonths.push(cursor)
    cursor = previousMonth(cursor)
  }
  billMonths.reverse()

  const windows = billMonths.map((billMonth) => getBillWindowForMonth(card.closingDay, card.dueDay, billMonth))
  const firstWindow = windows[0]
  const lastWindow = windows[windows.length - 1]
  if (!firstWindow || !lastWindow) return []
  const earliestStart = firstWindow.startDate
  const latestEnd = lastWindow.endDate

  const conditions = [
    eq(transactions.userId, user.id),
    eq(transactions.cardId, card.id),
    sql`${transactions.date} >= ${earliestStart}`,
    sql`${transactions.date} <= ${latestEnd}`,
  ]

  const validCategoryIds = (options?.categoryIds ?? []).filter((id) => UUID_RE.test(id))
  if (validCategoryIds.length > 0) {
    conditions.push(inArray(transactions.categoryId, validCategoryIds))
  }
  if (options?.search) {
    conditions.push(ilike(transactions.description, `%${options.search}%`))
  }

  const rows = await db
    .select({
      date: transactions.date,
      type: transactions.type,
      valueCents: transactions.valueCents,
    })
    .from(transactions)
    .where(and(...conditions))

  const totalsByBill = new Map<string, number>()
  for (const row of rows) {
    const bill = getBillMonthForDate(card.closingDay, String(row.date))
    totalsByBill.set(bill, (totalsByBill.get(bill) ?? 0) + signedBillCents(row.type, row.valueCents))
  }

  return windows.map((window) => ({
    billMonth: window.billMonth,
    label: formatBillLabel(window.billMonth),
    total: fromCents(totalsByBill.get(window.billMonth) ?? 0),
    startDate: window.startDate,
    endDate: window.endDate,
  }))
}
