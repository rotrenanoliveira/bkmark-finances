import 'server-only'

import { asc, eq } from 'drizzle-orm'
import { categories, db } from '@/db'
import { requireUser } from '@/lib/auth/session'
import type { CategoryListItem } from '@/modules/finance/types'

export async function getCategories(): Promise<CategoryListItem[]> {
  const user = await requireUser()
  const rows = await db
    .select()
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.type), asc(categories.name))

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type,
    color: row.color,
  }))
}
