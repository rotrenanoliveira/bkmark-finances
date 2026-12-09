import 'server-only'

export function getSessionTtlDays(): number {
  const raw = Number(process.env.SESSION_TTL_DAYS ?? 7)
  return Number.isFinite(raw) && raw > 0 ? raw : 7
}

export function getAccessCodeTtlMinutes(): number {
  const raw = Number(process.env.ACCESS_CODE_TTL_MINUTES ?? 10)
  return Number.isFinite(raw) && raw > 0 ? raw : 10
}

export function getHermodrUrl(): string {
  return process.env.HERMODR_URL ?? 'https://hermodr.vercel.app/api/send-mail'
}

export function getHermodrAppName(): string {
  return process.env.HERMODR_APP_NAME ?? 'dstopic'
}

export { SESSION_COOKIE } from '@/lib/auth/constants'
