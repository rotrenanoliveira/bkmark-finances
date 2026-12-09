'use server'

import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { categories, db, transactions } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { fail, ok, parseOrFail, type ActionResult, uuidSchema } from '@/lib/validation/common'
import { categoryInputSchema } from '@/lib/validation/finance'

function revalidateFinance() {
  revalidatePath('/')
  revalidatePath('/categories')
  revalidatePath('/transactions')
}

export async function createCategory(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(categoryInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  try {
    const [row] = await db
      .insert(categories)
      .values({
        userId: user.id,
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
      })
      .returning({ id: categories.id })
    revalidateFinance()
    return ok({ id: row!.id })
  } catch {
    return fail('A category with this name and type already exists')
  }
}

export async function updateCategory(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser()
  const parsed = parseOrFail(categoryInputSchema.extend({ id: uuidSchema }), input)
  if (!parsed.success) return fail(parsed.error)
  if (!parsed.data.id) return fail('Missing category id')

  try {
    const updated = await db
      .update(categories)
      .set({
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
      })
      .where(and(eq(categories.id, parsed.data.id), eq(categories.userId, user.id)))
      .returning({ id: categories.id })

    if (!updated.length) return fail('Category not found')
    revalidateFinance()
    return ok({ id: parsed.data.id })
  } catch {
    return fail('A category with this name and type already exists')
  }
}

export async function deleteCategory(idInput: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(uuidSchema, idInput)
  if (!parsed.success) return fail(parsed.error)

  const [usage] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(transactions)
    .where(and(eq(transactions.categoryId, parsed.data), eq(transactions.userId, user.id)))

  if ((usage?.count ?? 0) > 0) {
    return fail('Category is in use by transactions')
  }

  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.id, parsed.data), eq(categories.userId, user.id)))
    .returning({ id: categories.id })

  if (!deleted.length) return fail('Category not found')
  revalidateFinance()
  return ok(undefined)
}
