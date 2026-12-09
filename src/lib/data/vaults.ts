import 'server-only'

import { and, asc, count, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm'
import { db, vaults, vaultTransactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { fromCents } from '@/lib/money'
import type {
  VaultBalanceHistoryPoint,
  VaultListItem,
  VaultTransactionFilters,
  VaultTransactionItem,
} from '@/modules/finance/types'

const balanceExpr = sql<number>`
  coalesce(sum(case
    when ${vaultTransactions.type} = 'deposit' then ${vaultTransactions.valueCents}
    when ${vaultTransactions.type} = 'withdrawal' then -${vaultTransactions.valueCents}
    else ${vaultTransactions.valueCents}
  end), 0)::int
`

function monthBounds(month: string): { start: string; endExclusive: string } {
  const [yearPart, monthPart] = month.split('-')
  const y = Number(yearPart)
  const m = Number(monthPart)
  const start = `${month}-01`
  const endExclusive = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { start, endExclusive }
}

function toListItem(row: {
  id: string
  name: string
  color: string
  icon: string | null
  targetCents: number | null
  archivedAt: Date | null
  createdAt: Date
  balance: number | null
  transactionCount: number
}): VaultListItem {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    icon: row.icon,
    target: row.targetCents == null ? null : fromCents(row.targetCents),
    balance: fromCents(row.balance ?? 0),
    transactionCount: row.transactionCount,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function getVaultBalance(vaultId: string, userId?: string): Promise<number> {
  const user = userId ? { id: userId } : await requireUser()
  const [row] = await db
    .select({ balance: balanceExpr })
    .from(vaultTransactions)
    .where(and(eq(vaultTransactions.vaultId, vaultId), eq(vaultTransactions.userId, user.id)))
  return row?.balance ?? 0
}

export async function getVaults(includeArchived = false): Promise<VaultListItem[]> {
  const user = await requireUser()
  const conditions = [eq(vaults.userId, user.id)]
  if (!includeArchived) {
    conditions.push(isNull(vaults.archivedAt))
  }

  const rows = await db
    .select({
      id: vaults.id,
      name: vaults.name,
      color: vaults.color,
      icon: vaults.icon,
      targetCents: vaults.targetCents,
      archivedAt: vaults.archivedAt,
      createdAt: vaults.createdAt,
      balance: balanceExpr,
      transactionCount: sql<number>`count(${vaultTransactions.id})::int`,
    })
    .from(vaults)
    .leftJoin(vaultTransactions, eq(vaultTransactions.vaultId, vaults.id))
    .where(and(...conditions))
    .groupBy(vaults.id)
    .orderBy(asc(vaults.name))

  return rows.map(toListItem)
}

export async function getVaultById(vaultId: string): Promise<VaultListItem | null> {
  const user = await requireUser()
  const [row] = await db
    .select({
      id: vaults.id,
      name: vaults.name,
      color: vaults.color,
      icon: vaults.icon,
      targetCents: vaults.targetCents,
      archivedAt: vaults.archivedAt,
      createdAt: vaults.createdAt,
      balance: balanceExpr,
      transactionCount: sql<number>`count(${vaultTransactions.id})::int`,
    })
    .from(vaults)
    .leftJoin(vaultTransactions, eq(vaultTransactions.vaultId, vaults.id))
    .where(and(eq(vaults.id, vaultId), eq(vaults.userId, user.id)))
    .groupBy(vaults.id)
    .limit(1)

  if (!row) return null
  return toListItem(row)
}

export async function getVaultTransactions(
  vaultId: string,
  filters: VaultTransactionFilters = {},
): Promise<{ items: VaultTransactionItem[]; total: number }> {
  const user = await requireUser()
  const vault = await db.query.vaults.findFirst({
    where: and(eq(vaults.id, vaultId), eq(vaults.userId, user.id)),
  })
  if (!vault) return { items: [], total: 0 }

  const page = filters.page ?? 1
  const pageSize = filters.pageSize ?? 20
  const offset = (page - 1) * pageSize

  const conditions = [eq(vaultTransactions.vaultId, vaultId), eq(vaultTransactions.userId, user.id)]
  if (filters.month) {
    const { start, endExclusive } = monthBounds(filters.month)
    conditions.push(gte(vaultTransactions.date, start))
    conditions.push(lt(vaultTransactions.date, endExclusive))
  }

  const where = and(...conditions)
  const [totalRow] = await db.select({ total: count() }).from(vaultTransactions).where(where)

  const rows = await db
    .select()
    .from(vaultTransactions)
    .where(where)
    .orderBy(desc(vaultTransactions.date), desc(vaultTransactions.createdAt))
    .limit(pageSize)
    .offset(offset)

  return {
    total: totalRow?.total ?? 0,
    items: rows.map((row) => ({
      id: row.id,
      vaultId: row.vaultId,
      date: String(row.date),
      type: row.type,
      value: fromCents(row.valueCents),
      description: row.description,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}

export async function getVaultBalanceHistory(vaultId: string): Promise<VaultBalanceHistoryPoint[]> {
  const user = await requireUser()
  const vault = await db.query.vaults.findFirst({
    where: and(eq(vaults.id, vaultId), eq(vaults.userId, user.id)),
  })
  if (!vault) return []

  const rows = await db
    .select()
    .from(vaultTransactions)
    .where(and(eq(vaultTransactions.vaultId, vaultId), eq(vaultTransactions.userId, user.id)))
    .orderBy(asc(vaultTransactions.date), asc(vaultTransactions.createdAt))

  let running = 0
  return rows.map((row) => {
    if (row.type === 'deposit') running += row.valueCents
    else if (row.type === 'withdrawal') running -= row.valueCents
    else running += row.valueCents
    const date = String(row.date)
    return {
      date,
      timestamp: new Date(`${date}T12:00:00`).getTime(),
      balance: fromCents(running),
      description: row.description,
    }
  })
}

export async function getTotalInVaults(): Promise<number> {
  const user = await requireUser()
  const [row] = await db
    .select({ balance: balanceExpr })
    .from(vaultTransactions)
    .innerJoin(vaults, eq(vaultTransactions.vaultId, vaults.id))
    .where(and(eq(vaultTransactions.userId, user.id), isNull(vaults.archivedAt)))
  return fromCents(row?.balance ?? 0)
}

export async function getActiveVaultCount(): Promise<number> {
  const user = await requireUser()
  const [row] = await db
    .select({ total: count() })
    .from(vaults)
    .where(and(eq(vaults.userId, user.id), isNull(vaults.archivedAt)))
  return row?.total ?? 0
}

type HistoryRow = {
  id: string
  date: string
  createdAt: string
  type: 'deposit' | 'withdrawal' | 'adjustment'
  valueCents: number
}

/** Simulate balance after mutating history; returns false if any prefix goes negative. */
export function wouldHistoryGoNegative(
  items: HistoryRow[],
  mutate: {
    mode: 'update' | 'delete'
    id: string
    next?: {
      type: 'deposit' | 'withdrawal' | 'adjustment'
      valueCents: number
      date?: string
      createdAt?: string
    }
  },
): boolean {
  const nextItems = items
    .map((item) => {
      if (item.id !== mutate.id) return item
      if (mutate.mode === 'delete') return null
      const next = mutate.next
      if (!next) return item
      return {
        ...item,
        type: next.type,
        valueCents: next.valueCents,
        date: next.date ?? item.date,
        createdAt: next.createdAt ?? item.createdAt,
      }
    })
    .filter((item): item is HistoryRow => item !== null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))

  let running = 0
  for (const item of nextItems) {
    if (item.type === 'deposit') running += item.valueCents
    else if (item.type === 'withdrawal') running -= item.valueCents
    else running += item.valueCents
    if (running < 0) return true
  }
  return false
}
