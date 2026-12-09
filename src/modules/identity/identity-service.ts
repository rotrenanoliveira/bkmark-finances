import 'server-only'

import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm'
import { customAlphabet } from 'nanoid'
import { accessCodes, db, sessions, users } from '@/db'
import { cleanupExpired } from '@/lib/auth/cleanup'
import { constantTimeEqual, createSessionToken, sha256 } from '@/lib/auth/crypto'
import { getAccessCodeTtlMinutes, getHermodrAppName, getHermodrUrl, getSessionTtlDays } from '@/lib/auth/env'
import { deleteAllUserSessions, deleteCurrentSession, setSessionCookie } from '@/lib/auth/session'

const generateCode = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 6)

export const GENERIC_REQUEST_MESSAGE = 'If this e-mail is registered, we sent an access code'
const GENERIC_VERIFY_ERROR = 'Invalid or expired code'
const GENERIC_SEND_ERROR = 'Unable to send access code. Please try again later.'

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export async function requestAccessCode(emailInput: string): Promise<ActionResult> {
  const email = normalizeEmail(emailInput)

  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  })

  // Always return the same message whether or not the user exists / rate limit hit
  if (!user) {
    return { ok: true, data: undefined }
  }

  await cleanupExpired(user.id)

  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
  const recent = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(accessCodes)
    .where(and(eq(accessCodes.userId, user.id), gt(accessCodes.createdAt, fifteenMinutesAgo)))
    .then((rows) => rows[0]?.count ?? 0)

  if (recent >= 3) {
    return { ok: true, data: undefined }
  }

  await db
    .update(accessCodes)
    .set({ invalidatedAt: new Date() })
    .where(
      and(
        eq(accessCodes.userId, user.id),
        isNull(accessCodes.usedAt),
        isNull(accessCodes.invalidatedAt),
        gt(accessCodes.expiresAt, new Date()),
      ),
    )

  const plainCode = generateCode()
  const expiresAt = new Date(Date.now() + getAccessCodeTtlMinutes() * 60 * 1000)

  const [inserted] = await db
    .insert(accessCodes)
    .values({
      userId: user.id,
      codeHash: sha256(plainCode),
      expiresAt,
    })
    .returning({ id: accessCodes.id })

  try {
    const response = await fetch(getHermodrUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessCode: plainCode,
        mailto: email,
        app: getHermodrAppName(),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })

    if (!response.ok) {
      throw new Error(`Hermodr responded with ${response.status}`)
    }
  } catch (error) {
    await db.delete(accessCodes).where(eq(accessCodes.id, inserted.id))
    console.error('[auth] Failed to send access code email', error instanceof Error ? error.message : error)
    return { ok: false, error: GENERIC_SEND_ERROR }
  }

  return { ok: true, data: undefined }
}

export async function verifyAccessCode(
  emailInput: string,
  codeInput: string,
  meta?: { userAgent?: string | null; ip?: string | null },
): Promise<ActionResult<{ redirectTo: string }>> {
  const email = normalizeEmail(emailInput)
  const code = normalizeCode(codeInput)

  const user = await db.query.users.findFirst({
    where: eq(users.email, email),
  })
  if (!user) {
    return { ok: false, error: GENERIC_VERIFY_ERROR }
  }

  const now = new Date()
  const candidate = await db
    .select()
    .from(accessCodes)
    .where(
      and(
        eq(accessCodes.userId, user.id),
        isNull(accessCodes.usedAt),
        isNull(accessCodes.invalidatedAt),
        gt(accessCodes.expiresAt, now),
      ),
    )
    .orderBy(desc(accessCodes.createdAt))
    .limit(1)
    .then((rows) => rows[0] ?? null)

  if (!candidate) {
    return { ok: false, error: GENERIC_VERIFY_ERROR }
  }

  const matches = constantTimeEqual(candidate.codeHash, sha256(code))
  if (!matches) {
    const attempts = candidate.failedAttempts + 1
    await db
      .update(accessCodes)
      .set({
        failedAttempts: attempts,
        ...(attempts >= 5 ? { invalidatedAt: now } : {}),
      })
      .where(eq(accessCodes.id, candidate.id))
    return { ok: false, error: GENERIC_VERIFY_ERROR }
  }

  const sessionToken = createSessionToken()
  const sessionExpires = new Date(Date.now() + getSessionTtlDays() * 24 * 60 * 60 * 1000)

  await db.transaction(async (tx) => {
    await tx.update(accessCodes).set({ usedAt: now }).where(eq(accessCodes.id, candidate.id))
    await tx.insert(sessions).values({
      userId: user.id,
      tokenHash: sha256(sessionToken),
      expiresAt: sessionExpires,
      userAgent: meta?.userAgent ?? null,
      ip: meta?.ip ?? null,
    })
  })

  await cleanupExpired(user.id)
  await setSessionCookie(sessionToken, sessionExpires)
  return { ok: true, data: { redirectTo: '/' } }
}

export async function logout(): Promise<void> {
  await deleteCurrentSession()
}

export async function logoutAllDevices(userId: string): Promise<void> {
  await deleteAllUserSessions(userId)
}
