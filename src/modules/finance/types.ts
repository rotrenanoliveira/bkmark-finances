export type Transaction = {
  id: string
  date: string
  periodKey: string
  description: string
  /** Decimal amount for UI (converted from cents). */
  value: number
  type: 'income' | 'expense'
  category: string
  categoryColor: string
  categoryId: string
  payment: string
  cardId: string | null
}

export type CategoryListItem = {
  id: string
  name: string
  type: 'income' | 'expense'
  color: string
}

export type CardListItem = {
  id: string
  name: string
  closing: number
  due: number
  total: number
  color: string
  lastFour: string
}

export type UserProfile = {
  id: string
  name: string
  email: string
  currency: string
}

export type FinanceData = {
  user: UserProfile
  transactions: Transaction[]
  monthly: { month: string; income: number; expenses: number }[]
  categories: { name: string; value: number; color: string }[]
  methods: { name: string; value: number }[]
  categoryList: CategoryListItem[]
  cards: CardListItem[]
  totalInVaults: number
  activeVaultCount: number
}

export type TransactionDateBounds = {
  /** Earliest transaction date (`YYYY-MM-DD`), or null when the user has none. */
  start: string | null
  /** Latest transaction date (`YYYY-MM-DD`), or null when the user has none. */
  end: string | null
}

export type CategoryReportItem = {
  id: string
  name: string
  value: number
  color: string
  transactionCount: number
}

export type TransactionSummary = {
  income: number
  expenses: number
}

export type TransactionFilters = {
  /** Calendar year (`YYYY`). Omit to include every year. */
  year?: string
  month?: string
  /** Inclusive start month (`YYYY-MM`) for range filtering. */
  fromMonth?: string
  /** Inclusive end month (`YYYY-MM`) for range filtering. */
  toMonth?: string
  /** Inclusive start date (`YYYY-MM-DD`) for exact range filtering (e.g. card bill cycles). */
  fromDate?: string
  /** Inclusive end date (`YYYY-MM-DD`) for exact range filtering (e.g. card bill cycles). */
  toDate?: string
  categoryId?: string
  /** Multiple category UUIDs for cumulative filtering. */
  categoryIds?: string[]
  type?: 'income' | 'expense'
  /** Card uuid, or `"account"` for cash/account payments. */
  cardId?: string | 'account'
  /** Multiple payment methods (`"account"` and/or card UUIDs). */
  cardIds?: string[]
  search?: string
  page?: number
  pageSize?: number
}

export type CardBillWindow = {
  billMonth: string
  startDate: string
  endDate: string
  dueDate: string
}

export type CardBillSeriesPoint = {
  billMonth: string
  label: string
  total: number
  startDate: string
  endDate: string
}

export type VaultListItem = {
  id: string
  name: string
  color: string
  icon: string | null
  target: number | null
  balance: number
  transactionCount: number
  archivedAt: string | null
  createdAt: string
}

export type VaultTransactionItem = {
  id: string
  vaultId: string
  date: string
  type: 'deposit' | 'withdrawal' | 'adjustment'
  value: number
  description: string | null
  createdAt: string
}

export type VaultTransactionFilters = {
  month?: string
  page?: number
  pageSize?: number
}

export type VaultBalanceHistoryPoint = {
  date: string
  /** Epoch ms at noon local for time-scaled charts. */
  timestamp: number
  balance: number
  description: string | null
}
