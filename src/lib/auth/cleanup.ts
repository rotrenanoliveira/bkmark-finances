import 'server-only'

import { and, eq, lt, or, isNotNull } from 'drizzle-orm'
import { accessCodes, db, sessions } from '@/db'

/** Delete expired/used/invalidated access codes older than 24h and expired sessions for a user. */
export async function cleanupExpired(userId?: string): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const now = new Date()

  const codeConditions = [
    or(isNotNull(accessCodes.usedAt), isNotNull(accessCodes.invalidatedAt), lt(accessCodes.expiresAt, now))!,
    lt(accessCodes.createdAt, cutoff),
  ]
  if (userId) {
    codeConditions.push(eq(accessCodes.userId, userId))
  }

  await db.delete(accessCodes).where(and(...codeConditions))

  const sessionConditions = [lt(sessions.expiresAt, now)]
  if (userId) {
    sessionConditions.push(eq(sessions.userId, userId))
  }
  await db.delete(sessions).where(and(...sessionConditions))
}
