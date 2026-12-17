'use client'

import { Download, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { useQueryStates } from 'nuqs'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { type ComboboxOption, MultiCombobox, SingleCombobox } from '@/components/ui/combobox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  dashboardParsers,
  getRecentMonths,
  monthsBetween,
  monthToPeriodKey,
  resolveMonth,
  resolveTransactionMonth,
  resolveTransactionYear,
  transactionsParsers,
  yearsBetween,
} from '@/lib/search-params'
import type { CardListItem, CategoryListItem, TransactionDateBounds } from '@/modules/finance/types'

const ALL_VALUE = '__all__'

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  const normalizedOptions = useMemo(
    () => options.map((option) => ({ value: option.value === '' ? ALL_VALUE : option.value, label: option.label })),
    [options],
  )
  const normalizedValue = value === '' ? ALL_VALUE : value

  return (
    <Select
      items={normalizedOptions}
      value={normalizedValue}
      onValueChange={(next) => onChange(next == null || next === ALL_VALUE ? '' : next)}
    >
      <SelectTrigger aria-label={label} className="max-w-[180px] bg-card text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {normalizedOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function DashboardFilters({ initialMonth }: { initialMonth: string }) {
  const [isPending, startTransition] = useTransition()
  const [params, setParams] = useQueryStates(dashboardParsers, {
    shallow: false,
    startTransition,
  })

  const selectedMonth = resolveMonth(params.month ?? initialMonth)
  const monthOptions = useMemo(
    () => getRecentMonths(6, selectedMonth).map((m) => ({ value: m, label: monthToPeriodKey(m) })),
    [selectedMonth],
  )
  const typeOptions = useMemo(
    () => [
      { value: '', label: 'All types' },
      { value: 'income', label: 'Income' },
      { value: 'expense', label: 'Expense' },
    ],
    [],
  )

  return (
    <div className={`mb-5 flex flex-wrap items-center gap-2 transition-opacity ${isPending ? 'opacity-70' : ''}`}>
      <span className="mr-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <SlidersHorizontal size={14} />
        FILTERS
      </span>
      <FilterSelect
        label="Month"
        value={selectedMonth}
        options={monthOptions}
        onChange={(value) => void setParams({ month: value })}
      />
      <FilterSelect
        label="Transaction type"
        value={params.type ?? ''}
        options={typeOptions}
        onChange={(value) => void setParams({ type: (value || null) as 'income' | 'expense' | null })}
      />
    </div>
  )
}

export function TransactionsFilterBar({
  categories,
  cards,
  dateBounds,
  selectedCategoryIds,
  onSelectedCategoryIdsChange,
  selectedCardIds,
  onSelectedCardIdsChange,
  onExportCsv,
  isExporting = false,
}: {
  categories: CategoryListItem[]
  cards: CardListItem[]
  dateBounds: TransactionDateBounds
  selectedCategoryIds: string[]
  onSelectedCategoryIdsChange: (ids: string[]) => void
  selectedCardIds: string[]
  onSelectedCardIdsChange: (ids: string[]) => void
  onExportCsv?: () => void
  isExporting?: boolean
}) {
  const [isPending, startTransition] = useTransition()
  const [params, setParams] = useQueryStates(transactionsParsers, {
    shallow: false,
    startTransition,
  })
  const [searchInput, setSearchInput] = useState(params.q)

  useEffect(() => {
    setSearchInput(params.q)
  }, [params.q])

  useEffect(() => {
    if (searchInput === params.q) return
    const timer = setTimeout(() => {
      void setParams({ q: searchInput || null, page: null })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, params.q, setParams])

  const selectedYear = resolveTransactionYear(params.year)
  const selectedMonth = resolveTransactionMonth(params.month, selectedYear)

  useEffect(() => {
    if (!params.month || params.month === selectedMonth) return
    void setParams({ month: selectedMonth || null, page: null })
  }, [params.month, selectedMonth, setParams])

  const yearOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: '', label: 'All years', keywords: 'all years todos anos' },
      ...yearsBetween(dateBounds.start, dateBounds.end).map((year) => ({ value: year, label: year })),
    ],
    [dateBounds.start, dateBounds.end],
  )
  const monthOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: '', label: 'All months', keywords: 'all months todos meses' },
      ...monthsBetween(dateBounds.start, dateBounds.end, selectedYear || undefined).map((month) => ({
        value: month,
        label: monthToPeriodKey(month),
        keywords: `${month} ${monthToPeriodKey(month)}`,
      })),
    ],
    [dateBounds.start, dateBounds.end, selectedYear],
  )
  const categoryOptions = useMemo<ComboboxOption[]>(
    () => categories.map((c) => ({ value: c.id, label: c.name, color: c.color })),
    [categories],
  )
  const typeOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: '', label: 'All types', keywords: 'all types todos tipos' },
      { value: 'income', label: 'Income', keywords: 'income receita entrada' },
      { value: 'expense', label: 'Expense', keywords: 'expense despesa gasto' },
    ],
    [],
  )
  const paymentOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: 'account', label: 'Direct account', keywords: 'account direct cash conta' },
      ...cards.map((c) => ({ value: c.id, label: c.name })),
    ],
    [cards],
  )

  const selectedCategories = useMemo(
    () => categories.filter((c) => selectedCategoryIds.includes(c.id)),
    [categories, selectedCategoryIds],
  )
  const selectedPayments = useMemo(
    () => paymentOptions.filter((p) => selectedCardIds.includes(p.value)),
    [paymentOptions, selectedCardIds],
  )

  const hasFilters = Boolean(
    params.q ||
      selectedYear ||
      selectedMonth ||
      params.type ||
      selectedCategoryIds.length > 0 ||
      selectedCardIds.length > 0,
  )

  function resetPageIfNeeded() {
    if (params.page > 1) {
      void setParams({ page: null })
    }
  }

  function toggleCategory(id: string) {
    const next = selectedCategoryIds.includes(id)
      ? selectedCategoryIds.filter((item) => item !== id)
      : [...selectedCategoryIds, id]
    onSelectedCategoryIdsChange(next)
    resetPageIfNeeded()
  }

  function togglePayment(id: string) {
    const next = selectedCardIds.includes(id) ? selectedCardIds.filter((item) => item !== id) : [...selectedCardIds, id]
    onSelectedCardIdsChange(next)
    resetPageIfNeeded()
  }

  function clearAllFilters() {
    setSearchInput('')
    onSelectedCategoryIdsChange([])
    onSelectedCardIdsChange([])
    void setParams({ year: null, month: null, type: null, q: null, page: null })
  }

  return (
    <div className={`space-y-3 border-b border-border p-4 transition-opacity sm:p-5 ${isPending ? 'opacity-70' : ''}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="search-box">
          <Search size={16} />
          <input
            aria-label="Search transactions"
            placeholder="Search transactions"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <SingleCombobox
            label="Year"
            placeholder="All years"
            searchPlaceholder="Search year..."
            value={selectedYear}
            options={yearOptions}
            triggerClassName="w-[125px]"
            popupClassName="w-[160px]"
            onChange={(value) => {
              const nextYear = value || null
              const monthStillValid = !selectedMonth || !nextYear || selectedMonth.startsWith(`${nextYear}-`)
              void setParams({
                year: nextYear,
                month: monthStillValid ? selectedMonth || null : null,
                page: null,
              })
            }}
          />
          <SingleCombobox
            label="Month"
            placeholder="All months"
            searchPlaceholder="Search month..."
            value={selectedMonth}
            options={monthOptions}
            triggerClassName="w-[140px]"
            popupClassName="w-[180px]"
            onChange={(value) => void setParams({ month: value || null, page: null })}
          />
          <MultiCombobox
            label="Category"
            placeholder="All categories"
            searchPlaceholder="Search categories..."
            emptyText="No categories found."
            clearLabel="Show all categories"
            pluralLabel="categories"
            options={categoryOptions}
            selectedValues={selectedCategoryIds}
            onToggle={toggleCategory}
            onClear={() => {
              onSelectedCategoryIdsChange([])
              resetPageIfNeeded()
            }}
          />
          <SingleCombobox
            label="Type"
            placeholder="All types"
            searchPlaceholder="Search type..."
            value={params.type ?? ''}
            options={typeOptions}
            triggerClassName="w-[125px]"
            popupClassName="w-[160px]"
            onChange={(value) => void setParams({ type: (value || null) as 'income' | 'expense' | null, page: null })}
          />
          <MultiCombobox
            label="Payment method"
            placeholder="All methods"
            searchPlaceholder="Search payment method..."
            emptyText="No payment methods found."
            clearLabel="Show all methods"
            pluralLabel="methods"
            options={paymentOptions}
            selectedValues={selectedCardIds}
            onToggle={togglePayment}
            onClear={() => {
              onSelectedCardIdsChange([])
              resetPageIfNeeded()
            }}
          />
          {hasFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <RotateCcw size={13} />
              Clear
            </button>
          )}
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              disabled={isExporting}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-60"
            >
              <Download size={13} />
              {isExporting ? 'Exporting…' : 'Export CSV'}
            </button>
          )}
        </div>
      </div>

      {(selectedCategories.length > 0 || selectedPayments.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {selectedCategories.map((category) => (
            <button
              key={`cat-${category.id}`}
              type="button"
              onClick={() => toggleCategory(category.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-primary/20"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
              {category.name}
              <X className="size-3 text-muted-foreground" />
            </button>
          ))}
          {selectedPayments.map((payment) => (
            <button
              key={`pay-${payment.value}`}
              type="button"
              onClick={() => togglePayment(payment.value)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              {payment.label}
              <X className="size-3 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
