import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { SearchParams } from 'nuqs/server'
import { CategoryReportClient } from '@/components/finance/category-report-client'
import { PageHeading } from '@/components/finance/page-heading'
import { requireUser } from '@/lib/auth/session'
import { categoryReportSearchParamsCache, monthToPeriodKey } from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'
import type { TransactionFilters } from '@/modules/finance/types'

export const metadata: Metadata = {
  title: 'Category reports',
  description: 'Analyze your spending and income breakdown across categories over time.',
}

function formatPeriodLabel(fromMonth?: string, toMonth?: string): string {
  if (fromMonth && toMonth) {
    if (fromMonth === toMonth) return monthToPeriodKey(fromMonth)
    const [start, end] = fromMonth <= toMonth ? [fromMonth, toMonth] : [toMonth, fromMonth]
    return `${monthToPeriodKey(start)} – ${monthToPeriodKey(end)}`
  }
  if (fromMonth) return `From ${monthToPeriodKey(fromMonth)}`
  if (toMonth) return `Up to ${monthToPeriodKey(toMonth)}`
  return 'All time'
}

export default async function CategoryReportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const parsed = await categoryReportSearchParamsCache.parse(searchParams)

  const filters: TransactionFilters = {
    fromMonth: parsed.from ?? undefined,
    toMonth: parsed.to ?? undefined,
  }

  const [user, allCategories, dateBounds, items] = await Promise.all([
    requireUser(),
    financeService.listCategories(),
    financeService.transactionDateBounds(),
    financeService.categoryReport(filters),
  ])

  const expenseCategories = allCategories.filter((c) => c.type === 'expense')
  const periodLabel = formatPeriodLabel(filters.fromMonth, filters.toMonth)

  return (
    <>
      <PageHeading
        title="Category report"
        subtitle="Explore all spending categories with cumulative period and category filters."
        action={
          <Link className="button-secondary" href="/">
            <ArrowLeft size={15} />
            Back to dashboard
          </Link>
        }
      />

      <CategoryReportClient
        items={items}
        categories={expenseCategories}
        dateBounds={dateBounds}
        currency={user.currency}
        periodLabel={periodLabel}
      />
    </>
  )
}
