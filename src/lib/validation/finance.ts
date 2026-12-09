import { z } from 'zod'
import { dateStringSchema, dayOfMonthSchema, moneyDecimalSchema, monthSchema, uuidSchema } from './common'

export const transactionInputSchema = z.object({
  id: uuidSchema.optional(),
  date: dateStringSchema,
  description: z.string().trim().min(1).max(80),
  value: moneyDecimalSchema,
  type: z.enum(['income', 'expense']),
  categoryId: uuidSchema,
  cardId: uuidSchema.nullable().optional(),
})

export const cardInputSchema = z.object({
  id: uuidSchema.optional(),
  description: z.string().trim().min(1).max(80),
  closingDay: dayOfMonthSchema,
  dueDay: dayOfMonthSchema,
})

export const categoryInputSchema = z.object({
  id: uuidSchema.optional(),
  name: z.string().trim().min(1).max(60),
  type: z.enum(['income', 'expense']),
  color: z.string().trim().min(1).max(40),
})

export const vaultInputSchema = z.object({
  id: uuidSchema.optional(),
  name: z.string().trim().min(1).max(80),
  color: z.string().trim().min(1).max(40),
  icon: z.string().trim().max(40).nullable().optional(),
  target: z.union([moneyDecimalSchema, z.null()]).optional(),
  initialBalance: z.coerce.number().min(0).optional(),
})

export const vaultTransactionInputSchema = z.object({
  id: uuidSchema.optional(),
  vaultId: uuidSchema,
  date: dateStringSchema,
  type: z.enum(['deposit', 'withdrawal', 'adjustment']),
  value: z.coerce.number(),
  description: z.string().trim().max(120).nullable().optional(),
})

export const profileInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  currency: z.enum(['BRL', 'USD', 'EUR']),
})

export const transactionFiltersSchema = z.object({
  year: z
    .string()
    .regex(/^\d{4}$/, 'Invalid year')
    .optional(),
  month: monthSchema.optional(),
  categoryId: uuidSchema.optional(),
  type: z.enum(['income', 'expense']).optional(),
  cardId: z.union([uuidSchema, z.literal('account')]).optional(),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})
