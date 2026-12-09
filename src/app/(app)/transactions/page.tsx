import type { Metadata } from 'next'
import type { SearchParams } from 'nuqs/server'
import { TransactionsClient } from '@/components/finance/transactions-client'
import { requireUser } from '@/lib/auth/session'
import {
  previousMonth,
  resolveTransactionMonth,
  resolveTransactionYear,
  transactionsSearchParamsCache,
} from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'

export const metadata: Metadata = {
  title: 'Transactions',
  description: 'View, filter, and manage your income and expense transactions.',
}

const PAGE_SIZE = 25

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const parsed = await transactionsSearchParamsCache.parse(searchParams)
  const year = resolveTransactionYear(parsed.year)
  const month = resolveTransactionMonth(parsed.month, year)
  const page = Math.max(1, parsed.page)

  const summaryFilters = {
    year: year || undefined,
    month: month || undefined,
    type: parsed.type ?? undefined,
    search: parsed.q || undefined,
  }
  const prevMonth = month ? previousMonth(month) : null

  const [user, categories, cards, dateBounds, txPage, summary, previousSummary] = await Promise.all([
    requireUser(),
    financeService.listCategories(),
    financeService.listCards(),
    financeService.transactionDateBounds(),
    financeService.listTransactions({
      ...summaryFilters,
      page,
      pageSize: PAGE_SIZE,
    }),
    financeService.monthlySummary(summaryFilters),
    prevMonth
      ? financeService.monthlySummary({ ...summaryFilters, year: undefined, month: prevMonth })
      : Promise.resolve(null),
  ])

  return (
    <TransactionsClient
      transactions={txPage.items}
      total={txPage.total}
      initialSummary={summary}
      initialPreviousSummary={previousSummary}
      urlFilters={summaryFilters}
      page={page}
      pageSize={PAGE_SIZE}
      currency={user.currency}
      categories={categories}
      cards={cards}
      dateBounds={dateBounds}
    />
  )
}
