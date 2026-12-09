import { relations, type SQL, sql } from 'drizzle-orm'
import { date, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

export const categoryTypeEnum = pgEnum('category_type', ['income', 'expense'])
export const transactionTypeEnum = pgEnum('transaction_type', ['income', 'expense'])
export const vaultTransactionTypeEnum = pgEnum('vault_transaction_type', ['deposit', 'withdrawal', 'adjustment'])

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  currency: text('currency').notNull().default('BRL'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const accessCodes = pgTable(
  'access_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    invalidatedAt: timestamp('invalidated_at', { withTimezone: true }),
    failedAttempts: integer('failed_attempts').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('access_codes_user_created_idx').on(table.userId, table.createdAt)],
)

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    userAgent: text('user_agent'),
    ip: text('ip'),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

export const cards = pgTable('cards', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  description: text('description').notNull(),
  closingDay: integer('closing_day').notNull(),
  dueDay: integer('due_day').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: categoryTypeEnum('type').notNull(),
    color: text('color').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('categories_user_name_type_idx').on(table.userId, table.name, table.type)],
)

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    periodKey: text('period_key')
      .notNull()
      .generatedAlwaysAs(
        (): SQL =>
          sql`(ARRAY['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'])[EXTRACT(MONTH FROM date)::int] || '_' || EXTRACT(YEAR FROM date)::int::text`,
      ),
    description: text('description').notNull(),
    valueCents: integer('value_cents').notNull(),
    type: transactionTypeEnum('type').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    cardId: uuid('card_id').references(() => cards.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('transactions_user_date_idx').on(table.userId, table.date),
    index('transactions_user_period_idx').on(table.userId, table.periodKey),
    index('transactions_user_category_idx').on(table.userId, table.categoryId),
    index('transactions_user_card_idx').on(table.userId, table.cardId),
  ],
)

export const vaults = pgTable('vaults', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  color: text('color').notNull(),
  icon: text('icon'),
  targetCents: integer('target_cents'),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const vaultTransactions = pgTable(
  'vault_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vaultId: uuid('vault_id')
      .notNull()
      .references(() => vaults.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    type: vaultTransactionTypeEnum('type').notNull(),
    valueCents: integer('value_cents').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('vault_transactions_vault_date_idx').on(table.vaultId, table.date)],
)

export const usersRelations = relations(users, ({ many }) => ({
  accessCodes: many(accessCodes),
  sessions: many(sessions),
  cards: many(cards),
  categories: many(categories),
  transactions: many(transactions),
  vaults: many(vaults),
  vaultTransactions: many(vaultTransactions),
}))

export const cardsRelations = relations(cards, ({ one, many }) => ({
  user: one(users, { fields: [cards.userId], references: [users.id] }),
  transactions: many(transactions),
}))

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  user: one(users, { fields: [categories.userId], references: [users.id] }),
  transactions: many(transactions),
}))

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, { fields: [transactions.userId], references: [users.id] }),
  category: one(categories, { fields: [transactions.categoryId], references: [categories.id] }),
  card: one(cards, { fields: [transactions.cardId], references: [cards.id] }),
}))

export const vaultsRelations = relations(vaults, ({ one, many }) => ({
  user: one(users, { fields: [vaults.userId], references: [users.id] }),
  vaultTransactions: many(vaultTransactions),
}))

export const vaultTransactionsRelations = relations(vaultTransactions, ({ one }) => ({
  user: one(users, { fields: [vaultTransactions.userId], references: [users.id] }),
  vault: one(vaults, { fields: [vaultTransactions.vaultId], references: [vaults.id] }),
}))

export type User = typeof users.$inferSelect
export type AccessCode = typeof accessCodes.$inferSelect
export type Session = typeof sessions.$inferSelect
export type Card = typeof cards.$inferSelect
export type Category = typeof categories.$inferSelect
export type DbTransaction = typeof transactions.$inferSelect
export type Vault = typeof vaults.$inferSelect
export type VaultTransaction = typeof vaultTransactions.$inferSelect
