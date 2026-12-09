'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { cards, db, transactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { type ActionResult, fail, ok, parseOrFail, uuidSchema } from '@/lib/validation/common'
import { cardInputSchema } from '@/lib/validation/finance'

function revalidateFinance() {
  revalidatePath('/')
  revalidatePath('/cards')
  revalidatePath('/cards', 'layout')
  revalidatePath('/transactions')
}

export async function createCard(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(cardInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  const [row] = await db
    .insert(cards)
    .values({
      userId: user.id,
      description: parsed.data.description,
      closingDay: parsed.data.closingDay,
      dueDay: parsed.data.dueDay,
    })
    .returning({ id: cards.id })

  revalidateFinance()
  return ok({ id: row!.id })
}

export async function updateCard(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(cardInputSchema.extend({ id: uuidSchema }), input)
  if (!parsed.success) return fail(parsed.error)
  if (!parsed.data.id) return fail('Missing card id')

  const updated = await db
    .update(cards)
    .set({
      description: parsed.data.description,
      closingDay: parsed.data.closingDay,
      dueDay: parsed.data.dueDay,
    })
    .where(and(eq(cards.id, parsed.data.id), eq(cards.userId, user.id)))
    .returning({ id: cards.id })

  if (!updated.length) return fail('Card not found')
  revalidateFinance()
  return ok({ id: parsed.data.id })
}

/**
 * Safer delete: null out card_id on related transactions (account payment)
 * instead of blocking delete when the card has history.
 */
export async function deleteCard(idInput: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(uuidSchema, idInput)
  if (!parsed.success) return fail(parsed.error)

  const existing = await db.query.cards.findFirst({
    where: and(eq(cards.id, parsed.data), eq(cards.userId, user.id)),
  })
  if (!existing) return fail('Card not found')

  await db.transaction(async (tx) => {
    await tx
      .update(transactions)
      .set({ cardId: null, updatedAt: new Date() })
      .where(and(eq(transactions.cardId, parsed.data), eq(transactions.userId, user.id)))
    await tx.delete(cards).where(and(eq(cards.id, parsed.data), eq(cards.userId, user.id)))
  })

  revalidateFinance()
  return ok(undefined)
}
