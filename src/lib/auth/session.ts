import 'server-only'

import { and, eq, gt } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { db, sessions, users, type User } from '@/db'
import { cleanupExpired } from '@/lib/auth/cleanup'
import { createSessionToken, sha256 } from '@/lib/auth/crypto'
import { getSessionTtlDays, SESSION_COOKIE } from '@/lib/auth/env'

const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000

export type SessionUser = Pick<User, 'id' | 'name' | 'email' | 'currency'>

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (!token) return null

  const tokenHash = sha256(token)
  const now = new Date()

  const row = await db
    .select({
      sessionId: sessions.id,
      lastSeenAt: sessions.lastSeenAt,
      userId: users.id,
      name: users.name,
      email: users.email,
      currency: users.currency,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!row) return null

  if (now.getTime() - row.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS) {
    await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, row.sessionId))
  }

  return {
    id: row.userId,
    name: row.name,
    email: row.email,
    currency: row.currency,
  }
})

export async function requireUser(): Promise<SessionUser> {
  const user = await getSession()
  if (!user) {
    redirect('/login')
  }
  return user
}

export async function createSession(params: {
  userId: string
  userAgent?: string | null
  ip?: string | null
}): Promise<{ token: string; expiresAt: Date }> {
  await cleanupExpired(params.userId)

  const token = createSessionToken()
  const expiresAt = new Date(Date.now() + getSessionTtlDays() * 24 * 60 * 60 * 1000)

  await db.insert(sessions).values({
    userId: params.userId,
    tokenHash: sha256(token),
    expiresAt,
    userAgent: params.userAgent ?? null,
    ip: params.ip ?? null,
  })

  return { token, expiresAt }
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

export async function deleteCurrentSession(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)))
  }
  await clearSessionCookie()
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId))
  await clearSessionCookie()
}
