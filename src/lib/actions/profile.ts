'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, users } from '@/db'
import { requireUser } from '@/lib/auth/session'
import { fail, ok, parseOrFail, type ActionResult } from '@/lib/validation/common'
import { profileInputSchema } from '@/lib/validation/finance'

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseOrFail(profileInputSchema, input)
  if (!parsed.success) return fail(parsed.error)

  await db
    .update(users)
    .set({
      name: parsed.data.name,
      currency: parsed.data.currency,
    })
    .where(eq(users.id, user.id))

  revalidatePath('/', 'layout')
  return ok(undefined)
}
