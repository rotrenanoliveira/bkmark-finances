'use client'

import { RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useQueryStates } from 'nuqs'
import { useMemo, useTransition } from 'react'
import { type ComboboxOption, MultiCombobox, SingleCombobox } from '@/components/ui/combobox'
import { categoryReportParsers, monthsBetween, monthToPeriodKey } from '@/lib/search-params'
import type { CategoryListItem, TransactionDateBounds } from '@/modules/finance/types'

export function CategoryReportFilters({
  categories,
  dateBounds,
  selectedCategoryIds,
  onSelectedCategoryIdsChange,
}: {
  categories: CategoryListItem[]
  dateBounds: TransactionDateBounds
  selectedCategoryIds: string[]
  onSelectedCategoryIdsChange: (ids: string[]) => void
}) {
  const [isPending, startTransition] = useTransition()
  const [params, setParams] = useQueryStates(categoryReportParsers, {
    shallow: false,
    startTransition,
  })

  const availableMonths = useMemo(
    () => monthsBetween(dateBounds.start, dateBounds.end),
    [dateBounds.start, dateBounds.end],
  )

  const fromOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: '', label: 'Start: All time', keywords: 'all time inicio' },
      ...availableMonths.map((month) => ({
        value: month,
        label: `From ${monthToPeriodKey(month)}`,
        keywords: `${month} ${monthToPeriodKey(month)}`,
      })),
    ],
    [availableMonths],
  )

  const toOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: '', label: 'End: All time', keywords: 'all time fim' },
      ...availableMonths.map((month) => ({
        value: month,
        label: `To ${monthToPeriodKey(month)}`,
        keywords: `${month} ${monthToPeriodKey(month)}`,
      })),
    ],
    [availableMonths],
  )

  const categoryOptions = useMemo<ComboboxOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name, color: c.color })),
    [categories],
  )

  const selectedCategories = useMemo(
    () => categories.filter((c) => selectedCategoryIds.includes(c.id)),
    [categories, selectedCategoryIds],
  )
  const hasFilters = Boolean(params.from || params.to || selectedCategoryIds.length > 0)

  function toggleCategory(id: string) {
    const next = selectedCategoryIds.includes(id)
      ? selectedCategoryIds.filter((item) => item !== id)
      : [...selectedCategoryIds, id]
    onSelectedCategoryIdsChange(next)
  }

  function clearFilters() {
    onSelectedCategoryIdsChange([])
    void setParams({ from: null, to: null })
  }

  return (
    <section className={`panel mb-5 space-y-3 transition-opacity ${isPending ? 'opacity-70' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <SlidersHorizontal size={14} />
          FILTERS
        </span>
        <SingleCombobox
          label="From month"
          placeholder="Start: All time"
          searchPlaceholder="Search start month..."
          value={params.from ?? ''}
          options={fromOptions}
          onChange={(value) => void setParams({ from: value || null })}
        />
        <span className="text-xs text-muted-foreground">to</span>
        <SingleCombobox
          label="To month"
          placeholder="End: All time"
          searchPlaceholder="Search end month..."
          value={params.to ?? ''}
          options={toOptions}
          onChange={(value) => void setParams({ to: value || null })}
        />
        <MultiCombobox
          label="Filter categories"
          placeholder="All categories"
          searchPlaceholder="Search categories..."
          emptyText="No categories found."
          clearLabel="Show all categories"
          pluralLabel="categories"
          options={categoryOptions}
          selectedValues={selectedCategoryIds}
          onToggle={toggleCategory}
          onClear={() => onSelectedCategoryIdsChange([])}
          triggerClassName="min-w-[200px] max-w-[260px]"
        />
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <RotateCcw size={13} />
            Clear filters
          </button>
        )}
      </div>

      {selectedCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => toggleCategory(category.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-primary/20"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
              {category.name}
              <X className="size-3 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
