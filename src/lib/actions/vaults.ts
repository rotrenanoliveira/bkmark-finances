'use server'

import { and, asc, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db, vaults, vaultTransactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { getVaultBalance, wouldHistoryGoNegative } from '@/lib/data/vaults'
import { toCents } from '@/lib/money'
import { type ActionResult, dateStringSchema, fail, ok, parseOrFail, uuidSchema } from '@/lib/validation/common'
import { vaultInputSchema, vaultTransactionInputSchema } from '@/lib/validation/finance'

function revalidateVaultPaths(vaultId?: string) {
  revalidatePath('/')
  revalidatePath('/vaults')
  if (vaultId) revalidatePath(`/vaults/${vaultId}`)
}

export async function createVault(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(vaultInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const vaultId = await db.transaction(async (tx) => {
    const [vault] = await tx
      .insert(vaults)
      .values({
        userId: user.id,
        name: parsed.data.name,
        color: parsed.data.color,
        icon: parsed.data.icon ?? null,
        targetCents: parsed.data.target == null ? null : toCents(parsed.data.target),
      })
      .returning({ id: vaults.id })

    if (!vault) throw new Error('Failed to create vault')

    if (parsed.data.initialBalance && parsed.data.initialBalance > 0) {
      await tx.insert(vaultTransactions).values({
        userId: user.id,
        vaultId: vault.id,
        date: new Date().toISOString().slice(0, 10),
        type: 'deposit',
        valueCents: toCents(parsed.data.initialBalance),
        description: 'Initial balance',
      })
    }

    return vault.id
  })

  revalidateVaultPaths(vaultId)
  return ok({ id: vaultId })
}

export async function updateVault(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(vaultInputSchema.extend({ id: uuidSchema }), input)
  if (!parsed.success) return fail(parsed.error)
  if (!parsed.data.id) return fail('Missing vault id')

  const updated = await db
    .update(vaults)
    .set({
      name: parsed.data.name,
      color: parsed.data.color,
      icon: parsed.data.icon ?? null,
      targetCents: parsed.data.target == null ? null : toCents(parsed.data.target),
    })
    .where(and(eq(vaults.id, parsed.data.id), eq(vaults.userId, user.id)))
    .returning({ id: vaults.id })

  if (!updated.length) return fail('Vault not found')
  revalidateVaultPaths(parsed.data.id)
  return ok({ id: parsed.data.id })
}

export async function archiveVault(idInput: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(uuidSchema, idInput)
  if (!parsed.success) return fail(parsed.error)

  const balance = await getVaultBalance(parsed.data, user.id)
  if (balance !== 0) {
    return fail('Withdraw the remaining balance before archiving this vault.')
  }

  const updated = await db
    .update(vaults)
    .set({ archivedAt: new Date() })
    .where(and(eq(vaults.id, parsed.data), eq(vaults.userId, user.id)))
    .returning({ id: vaults.id })

  if (!updated.length) return fail('Vault not found')
  revalidateVaultPaths(parsed.data)
  return ok(undefined)
}

export async function createVaultTransaction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(vaultTransactionInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  if (parsed.data.type === 'adjustment') {
    return fail('Use updateVaultBalance for adjustments')
  }
  if (parsed.data.value <= 0) return fail('Amount must be greater than zero')

  const vault = await db.query.vaults.findFirst({
    where: and(eq(vaults.id, parsed.data.vaultId), eq(vaults.userId, user.id)),
  })
  if (!vault) return fail('Vault not found')

  const valueCents = toCents(parsed.data.value)
  if (parsed.data.type === 'withdrawal') {
    const balance = await getVaultBalance(parsed.data.vaultId, user.id)
    if (valueCents > balance) return fail('Withdrawal exceeds vault balance')
  }

  const [row] = await db
    .insert(vaultTransactions)
    .values({
      userId: user.id,
      vaultId: parsed.data.vaultId,
      date: parsed.data.date,
      type: parsed.data.type,
      valueCents,
      description: parsed.data.description ?? null,
    })
    .returning({ id: vaultTransactions.id })

  if (!row) return fail('Failed to create vault transaction')
  revalidateVaultPaths(parsed.data.vaultId)
  return ok({ id: row.id })
}

export async function updateVaultTransaction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(vaultTransactionInputSchema.extend({ id: uuidSchema }), input)
  if (!parsed.success) return fail(parsed.error)
  if (!parsed.data.id) return fail('Missing vault transaction id')

  const existing = await db.query.vaultTransactions.findFirst({
    where: and(eq(vaultTransactions.id, parsed.data.id), eq(vaultTransactions.userId, user.id)),
  })
  if (!existing) return fail('Vault transaction not found')

  const nextType = parsed.data.type
  const nextCents =
    nextType === 'adjustment' ? Math.round(parsed.data.value * 100) : toCents(Math.abs(parsed.data.value))

  if (nextType !== 'adjustment' && parsed.data.value <= 0) {
    return fail('Amount must be greater than zero')
  }

  const history = await db
    .select({
      id: vaultTransactions.id,
      date: vaultTransactions.date,
      createdAt: vaultTransactions.createdAt,
      type: vaultTransactions.type,
      valueCents: vaultTransactions.valueCents,
    })
    .from(vaultTransactions)
    .where(and(eq(vaultTransactions.vaultId, existing.vaultId), eq(vaultTransactions.userId, user.id)))
    .orderBy(asc(vaultTransactions.date), asc(vaultTransactions.createdAt))

  const historyRows = history.map((row) => ({
    id: row.id,
    date: String(row.date),
    createdAt: row.createdAt.toISOString(),
    type: row.type,
    valueCents: row.valueCents,
  }))

  if (
    wouldHistoryGoNegative(historyRows, {
      mode: 'update',
      id: existing.id,
      next: { type: nextType, valueCents: nextCents, date: parsed.data.date },
    })
  ) {
    return fail('Update would make vault balance negative at some point in history')
  }

  await db
    .update(vaultTransactions)
    .set({
      date: parsed.data.date,
      type: nextType,
      valueCents: nextCents,
      description: parsed.data.description ?? null,
    })
    .where(eq(vaultTransactions.id, existing.id))

  revalidateVaultPaths(existing.vaultId)
  return ok({ id: existing.id })
}

export async function deleteVaultTransaction(idInput: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(uuidSchema, idInput)
  if (!parsed.success) return fail(parsed.error)

  const existing = await db.query.vaultTransactions.findFirst({
    where: and(eq(vaultTransactions.id, parsed.data), eq(vaultTransactions.userId, user.id)),
  })
  if (!existing) return fail('Vault transaction not found')

  const history = await db
    .select({
      id: vaultTransactions.id,
      date: vaultTransactions.date,
      createdAt: vaultTransactions.createdAt,
      type: vaultTransactions.type,
      valueCents: vaultTransactions.valueCents,
    })
    .from(vaultTransactions)
    .where(and(eq(vaultTransactions.vaultId, existing.vaultId), eq(vaultTransactions.userId, user.id)))
    .orderBy(asc(vaultTransactions.date), asc(vaultTransactions.createdAt))

  const historyRows = history.map((row) => ({
    id: row.id,
    date: String(row.date),
    createdAt: row.createdAt.toISOString(),
    type: row.type,
    valueCents: row.valueCents,
  }))

  if (wouldHistoryGoNegative(historyRows, { mode: 'delete', id: existing.id })) {
    return fail('Delete would make vault balance negative at some point in history')
  }

  await db.delete(vaultTransactions).where(eq(vaultTransactions.id, existing.id))
  revalidateVaultPaths(existing.vaultId)
  return ok(undefined)
}

const updateVaultBalanceSchema = z.object({
  vaultId: uuidSchema,
  date: dateStringSchema,
  value: z.coerce.number().min(0, 'Balance cannot be negative'),
  description: z.string().trim().max(120).nullable().optional(),
})

export async function updateVaultBalance(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(updateVaultBalanceSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const vault = await db.query.vaults.findFirst({
    where: and(eq(vaults.id, parsed.data.vaultId), eq(vaults.userId, user.id)),
  })
  if (!vault) return fail('Vault not found')

  const current = await getVaultBalance(parsed.data.vaultId, user.id)
  const targetCents = Math.round(parsed.data.value * 100)
  if (targetCents < 0) return fail('Balance cannot be negative')

  const delta = targetCents - current
  if (delta === 0) return fail('Balance is already at the target amount')

  const [row] = await db
    .insert(vaultTransactions)
    .values({
      userId: user.id,
      vaultId: parsed.data.vaultId,
      date: parsed.data.date,
      type: 'adjustment',
      valueCents: delta,
      description: parsed.data.description ?? 'Balance adjustment',
    })
    .returning({ id: vaultTransactions.id })

  if (!row) return fail('Failed to update vault balance')
  revalidateVaultPaths(parsed.data.vaultId)
  return ok({ id: row.id })
}
