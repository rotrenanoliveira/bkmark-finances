'use client'

import { useMemo, useState } from 'react'
import { CategoryReportFilters } from '@/components/finance/category-report-filters'
import { CategoryReportChart } from '@/components/finance-charts'
import type { CategoryListItem, CategoryReportItem, TransactionDateBounds } from '@/modules/finance/types'

export function CategoryReportClient({
  items,
  categories,
  dateBounds,
  currency,
  periodLabel,
}: {
  items: CategoryReportItem[]
  categories: CategoryListItem[]
  dateBounds: TransactionDateBounds
  currency: string
  periodLabel: string
}) {
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])

  const filteredItems = useMemo(() => {
    if (selectedCategoryIds.length === 0) return items
    const selectedSet = new Set(selectedCategoryIds)
    return items.filter((item) => selectedSet.has(item.id))
  }, [items, selectedCategoryIds])

  return (
    <>
      <CategoryReportFilters
        categories={categories}
        dateBounds={dateBounds}
        selectedCategoryIds={selectedCategoryIds}
        onSelectedCategoryIdsChange={setSelectedCategoryIds}
      />

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Spending distribution</h2>
            <p className="panel-subtitle">Period · {periodLabel}</p>
          </div>
        </div>
        {filteredItems.length > 0 ? (
          <CategoryReportChart data={filteredItems} currency={currency} periodLabel={periodLabel} />
        ) : (
          <p className="py-16 text-center text-sm text-muted-foreground">
            No expenses match the selected period and categories.
          </p>
        )}
      </section>
    </>
  )
}
