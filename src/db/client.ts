import 'server-only'

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

type PostgresClient = ReturnType<typeof postgres>
type Db = ReturnType<typeof drizzle<typeof schema>>

const globalForDb = globalThis as unknown as {
  postgresClient: PostgresClient | undefined
  drizzleDb: Db | undefined
}

function getClient(): PostgresClient {
  if (globalForDb.postgresClient) return globalForDb.postgresClient
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL is not set')
  }
  const client = postgres(url, { max: 10, prepare: false })
  if (process.env.NODE_ENV !== 'production') {
    globalForDb.postgresClient = client
  }
  return client
}

function getDb(): Db {
  if (globalForDb.drizzleDb) return globalForDb.drizzleDb
  const instance = drizzle(getClient(), { schema })
  if (process.env.NODE_ENV !== 'production') {
    globalForDb.drizzleDb = instance
  }
  return instance
}

/** Lazy Drizzle client — connection opens on first use. */
export const db = new Proxy({} as Db, {
  get(_target, prop, receiver) {
    const instance = getDb()
    const value = Reflect.get(instance, prop, receiver)
    return typeof value === 'function' ? value.bind(instance) : value
  },
})

export type Database = Db
