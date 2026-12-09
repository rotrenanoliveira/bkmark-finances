import { z } from 'zod'

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid e-mail address').max(254)

export const accessCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9A-Z]{6}$/, 'Enter the 6-character access code')

export const moneyDecimalSchema = z.coerce.number().positive('Amount must be greater than zero')

export const dayOfMonthSchema = z.coerce.number().int().min(1).max(31)

export const uuidSchema = z.string().uuid()

export const dateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')

export const monthSchema = z.string().regex(/^\d{4}-\d{2}$/, 'Invalid month')

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data }
}

export function fail(error: string): ActionResult<never> {
  return { ok: false, error }
}

export function parseOrFail<T>(
  schema: z.ZodType<T>,
  input: unknown,
): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(input)
  if (!result.success) {
    return { success: false, error: result.error.issues[0]?.message ?? 'Invalid input' }
  }
  return { success: true, data: result.data }
}
