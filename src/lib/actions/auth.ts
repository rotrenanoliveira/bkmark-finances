'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/session'
import { type ActionResult, accessCodeSchema, emailSchema, fail, ok, parseOrFail } from '@/lib/validation/common'
import {
  GENERIC_REQUEST_MESSAGE,
  logout as identityLogout,
  requestAccessCode as identityRequestAccessCode,
  verifyAccessCode as identityVerifyAccessCode,
  logoutAllDevices,
} from '@/modules/identity/identity-service'

const requestSchema = z.object({ email: emailSchema })
const verifySchema = z.object({ email: emailSchema, code: accessCodeSchema })

export async function requestAccessCode(formData: FormData): Promise<ActionResult<{ message: string }>> {
  const parsed = parseOrFail(requestSchema, {
    email: formData.get('email'),
  })
  if (!parsed.success) return fail(parsed.error)

  const result = await identityRequestAccessCode(parsed.data.email)
  if (!result.ok) return fail(result.error)
  return ok({ message: GENERIC_REQUEST_MESSAGE })
}

export async function verifyAccessCode(formData: FormData): Promise<ActionResult> {
  const parsed = parseOrFail(verifySchema, {
    email: formData.get('email'),
    code: formData.get('code'),
  })
  if (!parsed.success) return fail(parsed.error)

  const hdrs = await headers()
  const result = await identityVerifyAccessCode(parsed.data.email, parsed.data.code, {
    userAgent: hdrs.get('user-agent'),
    ip: hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ?? hdrs.get('x-real-ip'),
  })

  if (!result.ok) return fail(result.error)
  redirect(result.data.redirectTo)
}

export async function logoutAction(): Promise<void> {
  await identityLogout()
  redirect('/login')
}

export async function signOutAllDevicesAction(): Promise<void> {
  const user = await requireUser()
  await logoutAllDevices(user.id)
  redirect('/login')
}
