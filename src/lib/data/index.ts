import 'server-only'

import { requireUser } from '@/lib/auth/session'
import { getCards, getUpcomingCardBills } from '@/lib/data/cards'
import { getCategories } from '@/lib/data/categories'
import {
  getExpensesByCategory,
  getMonthlySeries,
  getSpendingByPaymentMethod,
  getTransactions,
} from '@/lib/data/transactions'
import { getActiveVaultCount, getTotalInVaults } from '@/lib/data/vaults'
import type { FinanceData } from '@/modules/finance/types'

export {
  getBillMonthForDate,
  getBillWindowForMonth,
  getCardBillSeries,
  getCardById,
  getCardDateBounds,
  getCards,
  getCurrentBillMonth,
  getUpcomingCardBills,
} from '@/lib/data/cards'
export { getCategories } from '@/lib/data/categories'
export type { TransactionsExportResult } from '@/lib/data/transactions'
export {
  getCategoryReport,
  getExpensesByCategory,
  getMonthlySeries,
  getMonthlySummary,
  getSpendingByPaymentMethod,
  getTransactionCount,
  getTransactionDateBounds,
  getTransactions,
  listTransactionsForExport,
} from '@/lib/data/transactions'
export {
  getActiveVaultCount,
  getTotalInVaults,
  getVaultBalance,
  getVaultBalanceHistory,
  getVaultById,
  getVaults,
  getVaultTransactions,
} from '@/lib/data/vaults'
export type {
  CardListItem,
  CategoryListItem,
  FinanceData,
  Transaction,
  TransactionFilters,
  UserProfile,
  VaultBalanceHistoryPoint,
  VaultListItem,
  VaultTransactionFilters,
  VaultTransactionItem,
} from '@/modules/finance/types'

/** Compatibility loader used by the dashboard RSC — same name as the former mock. */
export async function getFinanceData(month?: string): Promise<FinanceData> {
  const user = await requireUser()
  const selectedMonth = month ?? new Date().toISOString().slice(0, 7)

  const [txPage, monthly, categories, methods, categoryList, cards, upcoming, totalInVaults, activeVaultCount] =
    await Promise.all([
      getTransactions({ month: selectedMonth, page: 1, pageSize: 100 }),
      getMonthlySeries(),
      getExpensesByCategory(selectedMonth),
      getSpendingByPaymentMethod(selectedMonth),
      getCategories(),
      getCards(),
      getUpcomingCardBills(),
      getTotalInVaults(),
      getActiveVaultCount(),
    ])

  // Prefer bill-window totals on the dashboard cards strip
  const cardById = new Map(upcoming.map((c) => [c.id, c]))
  const mergedCards = cards.map((c) => cardById.get(c.id) ?? c)

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      currency: user.currency,
    },
    transactions: txPage.items,
    monthly,
    categories,
    methods,
    categoryList,
    cards: mergedCards,
    totalInVaults,
    activeVaultCount,
  }
}
