import { config } from 'dotenv'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../src/db/schema'

config({ path: '.env.local' })
config({ path: '.env' })

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is required')

  const email = (process.env.SEED_USER_EMAIL ?? 'johndoe@example.com').trim().toLowerCase()
  const name = process.env.SEED_USER_NAME ?? 'John Doe'

  const client = postgres(url, { max: 1 })
  const db = drizzle(client, { schema })

  console.log('Clearing database...')
  await db.delete(schema.vaultTransactions)
  await db.delete(schema.vaults)
  await db.delete(schema.transactions)
  await db.delete(schema.cards)
  await db.delete(schema.categories)
  await db.delete(schema.sessions)
  await db.delete(schema.accessCodes)
  await db.delete(schema.users)

  const [user] = await db.insert(schema.users).values({ name, email, currency: 'BRL' }).returning()

  console.log(`Created user ${user?.name} <${user?.email}>`)

  const categoryRows = await db
    .insert(schema.categories)
    .values([
      { userId: user?.id, name: 'Salary', type: 'income', color: 'var(--chart-1)' },
      { userId: user?.id, name: 'Freelance', type: 'income', color: 'var(--chart-2)' },
      { userId: user?.id, name: 'Investments', type: 'income', color: 'var(--chart-4)' },
      { userId: user?.id, name: 'Housing', type: 'expense', color: 'var(--chart-3)' },
      { userId: user?.id, name: 'Groceries', type: 'expense', color: 'var(--chart-2)' },
      { userId: user?.id, name: 'Dining', type: 'expense', color: 'var(--chart-4)' },
      { userId: user?.id, name: 'Transport', type: 'expense', color: 'var(--chart-5)' },
      { userId: user?.id, name: 'Utilities', type: 'expense', color: 'var(--chart-1)' },
      { userId: user?.id, name: 'Health', type: 'expense', color: 'var(--chart-5)' },
      { userId: user?.id, name: 'Education', type: 'expense', color: 'var(--chart-4)' },
    ])
    .returning()

  const byName = Object.fromEntries(categoryRows.map((c) => [c.name, c.id])) as Record<string, string>

  const [nubank, inter] = await db
    .insert(schema.cards)
    .values([
      { userId: user?.id, description: 'Nubank', closingDay: 12, dueDay: 19 },
      { userId: user?.id, description: 'Inter Black', closingDay: 18, dueDay: 25 },
    ])
    .returning()

  await db.insert(schema.transactions).values([
    {
      userId: user?.id,
      date: '2026-12-08',
      description: 'Monthly salary',
      valueCents: 1280000,
      type: 'income',
      categoryId: byName.Salary!,
      cardId: null,
    },
    {
      userId: user?.id,
      date: '2026-12-07',
      description: 'Market São Jorge',
      valueCents: 48270,
      type: 'expense',
      categoryId: byName.Groceries!,
      cardId: nubank?.id,
    },
    {
      userId: user?.id,
      date: '2026-12-06',
      description: 'Studio rental',
      valueCents: 240000,
      type: 'expense',
      categoryId: byName.Housing!,
      cardId: null,
    },
    {
      userId: user?.id,
      date: '2026-12-05',
      description: 'Freelance project',
      valueCents: 185000,
      type: 'income',
      categoryId: byName.Freelance!,
      cardId: null,
    },
    {
      userId: user?.id,
      date: '2026-12-04',
      description: 'Vento Café',
      valueCents: 3850,
      type: 'expense',
      categoryId: byName.Dining!,
      cardId: inter?.id,
    },
    {
      userId: user?.id,
      date: '2026-12-03',
      description: 'Ride share',
      valueCents: 2690,
      type: 'expense',
      categoryId: byName.Transport!,
      cardId: nubank?.id,
    },
    {
      userId: user?.id,
      date: '2026-12-02',
      description: 'Electricity bill',
      valueCents: 16842,
      type: 'expense',
      categoryId: byName.Utilities!,
      cardId: null,
    },
    {
      userId: user?.id,
      date: '2026-12-01',
      description: 'December dividend',
      valueCents: 62000,
      type: 'income',
      categoryId: byName.Investments!,
      cardId: null,
    },
    {
      userId: user?.id,
      date: '2026-11-28',
      description: 'Farmácia Central',
      valueCents: 9420,
      type: 'expense',
      categoryId: byName.Health!,
      cardId: inter?.id,
    },
    {
      userId: user?.id,
      date: '2026-11-26',
      description: 'Groceries',
      valueCents: 31980,
      type: 'expense',
      categoryId: byName.Groceries!,
      cardId: nubank?.id,
    },
  ])

  const [emergency, travel] = await db
    .insert(schema.vaults)
    .values([
      { userId: user?.id, name: 'Emergency', color: '#5f8a70', icon: 'shield', targetCents: 1000000 },
      { userId: user?.id, name: 'Travel', color: '#6b7fd7', icon: 'plane', targetCents: 500000 },
    ])
    .returning()

  await db.insert(schema.vaultTransactions).values([
    {
      userId: user?.id,
      vaultId: emergency?.id,
      date: '2026-11-01',
      type: 'deposit',
      valueCents: 250000,
      description: 'Initial balance',
    },
    {
      userId: user?.id,
      vaultId: travel?.id,
      date: '2026-11-15',
      type: 'deposit',
      valueCents: 80000,
      description: 'Initial balance',
    },
  ])

  console.log('Seed complete.')
  await client.end()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
