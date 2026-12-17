'use client'

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CreditCard,
  Download,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  TrendingUp,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useQueryStates } from 'nuqs'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { formatDate, formatMoney, formatMonthLabel } from '@/components/finance/format'
import { computePercentChange, SummaryCard } from '@/components/finance/summary-card'
import { MobileTransactionList, TransactionTable } from '@/components/finance/transaction-table'
import { CardBillTrendChart, CardTopCategoriesChart } from '@/components/finance-charts'
import { type ComboboxOption, MultiCombobox, SingleCombobox } from '@/components/ui/combobox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  createTransaction,
  deleteTransaction,
  exportCardTransactionsCsv,
  type FilteredCardDetailResult,
  getFilteredCardDetail,
  updateTransaction,
} from '@/lib/actions/transactions'
import { downloadTextFile } from '@/lib/csv/download'
import { cardDetailParsers, monthToPeriodKey } from '@/lib/search-params'
import type {
  CardBillSeriesPoint,
  CardBillWindow,
  CardListItem,
  CategoryListItem,
  CategoryReportItem,
  Transaction,
  TransactionSummary,
} from '@/modules/finance/types'

const TRANSACTION_TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const

export function CardDetailClient({
  card,
  transactions,
  total,
  initialSummary,
  initialPreviousSummary,
  initialBillSeries,
  initialTopCategories,
  activeBill,
  currentBill,
  billWindow,
  availableBills,
  search,
  page,
  pageSize,
  currency,
  categories,
  cards,
}: {
  card: CardListItem
  transactions: Transaction[]
  total: number
  initialSummary: TransactionSummary
  initialPreviousSummary: TransactionSummary | null
  initialBillSeries: CardBillSeriesPoint[]
  initialTopCategories: CategoryReportItem[]
  activeBill: string
  currentBill: string
  billWindow: CardBillWindow | null
  availableBills: string[]
  search: string
  page: number
  pageSize: number
  currency: string
  categories: CategoryListItem[]
  cards: CardListItem[]
}) {
  const [isPending, startTransition] = useTransition()
  const [params, setParams] = useQueryStates(cardDetailParsers, {
    shallow: false,
    startTransition,
  })
  const [searchInput, setSearchInput] = useState(params.q)

  // Category filter is strictly local/logical (NOT stored in nuqs).
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [filteredData, setFilteredData] = useState<FilteredCardDetailResult | null>(null)
  const [isFiltering, setIsFiltering] = useState(false)
  const requestSeqRef = useRef(0)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isExporting, setIsExporting] = useState(false)

  async function handleExportCsv() {
    setIsExporting(true)
    setError('')
    try {
      const result = await exportCardTransactionsCsv({
        cardId: card.id,
        bill: activeBill,
        search: search || undefined,
        categoryIds: selectedCategoryIds.length ? selectedCategoryIds : undefined,
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      downloadTextFile(result.data.filename, result.data.csv)
    } catch {
      setError('Failed to export CSV')
    } finally {
      setIsExporting(false)
    }
  }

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

  const hasLocalCategoryFilter = selectedCategoryIds.length > 0

  const fetchFiltered = useCallback(
    async (categoryIds: string[], targetPage: number) => {
      const seq = ++requestSeqRef.current
      setIsFiltering(true)
      try {
        const result = await getFilteredCardDetail({
          cardId: card.id,
          bill: activeBill,
          search: search || undefined,
          categoryIds,
          page: targetPage,
          pageSize,
        })
        if (seq !== requestSeqRef.current) return
        if (result.ok) {
          setFilteredData(result.data)
        } else {
          setError(result.error)
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsFiltering(false)
        }
      }
    },
    [card.id, activeBill, search, pageSize],
  )

  useEffect(() => {
    if (!hasLocalCategoryFilter) {
      requestSeqRef.current += 1
      setFilteredData(null)
      setIsFiltering(false)
      return
    }
    void fetchFiltered(selectedCategoryIds, page)
  }, [hasLocalCategoryFilter, selectedCategoryIds, page, fetchFiltered])

  const activeTransactions = hasLocalCategoryFilter && filteredData ? filteredData.items : transactions
  const activeTotal = hasLocalCategoryFilter && filteredData ? filteredData.total : total
  const activeSummary = hasLocalCategoryFilter && filteredData ? filteredData.summary : initialSummary
  const activePreviousSummary =
    hasLocalCategoryFilter && filteredData ? filteredData.previousSummary : initialPreviousSummary
  const activeBillSeries = hasLocalCategoryFilter && filteredData ? filteredData.billSeries : initialBillSeries
  const activeTopCategories = hasLocalCategoryFilter && filteredData ? filteredData.topCategories : initialTopCategories

  const pageCount = Math.max(1, Math.ceil(activeTotal / pageSize))

  const periodLabel = activeBill === 'all' ? 'All bills' : formatMonthLabel(activeBill)
  const periodSubtitle = billWindow
    ? `${formatDate(billWindow.startDate)} – ${formatDate(billWindow.endDate)}`
    : 'All bills'

  const billTotal = activeSummary.expenses - activeSummary.income
  const previousBillTotal = activePreviousSummary ? activePreviousSummary.expenses - activePreviousSummary.income : null
  const expenseChange = previousBillTotal !== null ? computePercentChange(billTotal, previousBillTotal) : null

  const { averageBill, activeBillsCount } = useMemo(() => {
    const nonZero = activeBillSeries.filter((point) => point.total > 0)
    if (nonZero.length === 0) return { averageBill: 0, activeBillsCount: 0 }
    const sum = nonZero.reduce((acc, point) => acc + point.total, 0)
    return { averageBill: sum / nonZero.length, activeBillsCount: nonZero.length }
  }, [activeBillSeries])

  const averageTicket = activeTotal > 0 ? billTotal / activeTotal : 0

  const billOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: 'all', label: 'All bills', keywords: 'all bills todas faturas' },
      ...availableBills.map((bill) => ({
        value: bill,
        label: `${monthToPeriodKey(bill)}${bill === currentBill ? ' (Current)' : ''}`,
        keywords: `${bill} ${monthToPeriodKey(bill)} ${formatMonthLabel(bill)} ${bill === currentBill ? 'current atual fatura' : 'fatura'}`,
      })),
    ],
    [availableBills, currentBill],
  )

  const categoryOptions = useMemo<ComboboxOption[]>(
    () => categories.map((category) => ({ value: category.id, label: category.name, color: category.color })),
    [categories],
  )

  const selectedCategories = useMemo(
    () => categories.filter((category) => selectedCategoryIds.includes(category.id)),
    [categories, selectedCategoryIds],
  )

  const hasFilters = Boolean(params.q || activeBill !== currentBill || selectedCategoryIds.length > 0)

  function resetPageIfNeeded() {
    if (params.page > 1) {
      void setParams({ page: null })
    }
  }

  function toggleCategory(id: string) {
    setSelectedCategoryIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
    resetPageIfNeeded()
  }

  function clearAllFilters() {
    setSearchInput('')
    setSelectedCategoryIds([])
    void setParams({ bill: null, q: null, page: null })
  }

  function handleSubmit(formData: FormData) {
    setError('')
    const categoryId = String(formData.get('categoryId'))
    const cardIdRaw = String(formData.get('cardId'))
    const payload = {
      id: selected?.id,
      date: String(formData.get('date')),
      description: String(formData.get('description')),
      value: Number(formData.get('value')),
      type: String(formData.get('type')) as Transaction['type'],
      categoryId,
      cardId: cardIdRaw === 'account' ? null : cardIdRaw,
    }

    startTransition(async () => {
      const result = selected ? await updateTransaction(payload) : await createTransaction(payload)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setDialogOpen(false)
      setSelected(null)
      setNotice(selected ? 'Transaction updated.' : 'Transaction added.')
      if (hasLocalCategoryFilter) {
        await fetchFiltered(selectedCategoryIds, page)
      }
    })
  }

  function handleRemove(id: string) {
    setError('')
    startTransition(async () => {
      const result = await deleteTransaction(id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNotice('Transaction removed.')
      if (hasLocalCategoryFilter) {
        await fetchFiltered(selectedCategoryIds, page)
      }
    })
  }

  const renderActions = (item: Transaction) => (
    <div className="flex">
      <button
        type="button"
        className="subtle-icon"
        onClick={() => {
          setSelected(item)
          setError('')
          setDialogOpen(true)
        }}
        aria-label={`Edit ${item.description}`}
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        className="subtle-icon"
        disabled={isPending}
        onClick={() => handleRemove(item.id)}
        aria-label={`Delete ${item.description}`}
      >
        <X size={15} />
      </button>
    </div>
  )

  return (
    <>
      {(notice || error) && (
        <div
          role="status"
          className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            error ? 'border-destructive/30 bg-destructive/5' : 'border-primary/20 bg-primary/5'
          }`}
        >
          <span className="flex items-center gap-2">
            <Check size={16} />
            {error || notice}
          </span>
          <button
            type="button"
            onClick={() => {
              setNotice('')
              setError('')
            }}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <Link
        href="/cards"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={15} />
        All cards
      </Link>

      <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="eyebrow mb-2">CARD DETAILS</p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-[30px]">{card.name}</h1>
            <span className="rounded-lg border border-border bg-muted/60 px-2.5 py-1 font-mono text-xs text-muted-foreground">
              •••• {card.lastFour}
            </span>
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar size={14} />
              Closes every {card.closing}th · Due every {card.due}th
            </span>
            {billWindow && (
              <span>
                · Cycle {formatDate(billWindow.startDate)} – {formatDate(billWindow.endDate)}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="button-primary"
            onClick={() => {
              setSelected(null)
              setError('')
              setDialogOpen(true)
            }}
          >
            <Plus size={16} />
            New transaction
          </button>
        </div>
      </div>

      <div
        className={`mb-5 grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${isFiltering || isPending ? 'opacity-70' : ''}`}
      >
        <SummaryCard
          currency={currency}
          label={activeBill === 'all' ? 'Total spent' : 'Bill total'}
          value={billTotal}
          icon={<ArrowUpRight size={17} />}
          tone="expense"
          period={periodSubtitle}
          change={expenseChange}
        />

        <div className="panel !p-5">
          <div className="mb-5 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Average per bill</span>
            <span className="summary-icon summary-icon--balance">
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <span className="font-mono text-[26px] font-medium tracking-tight sm:text-[30px]">
              {formatMoney(averageBill, currency)}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {activeBillsCount > 0
              ? `Across ${activeBillsCount} ${activeBillsCount === 1 ? 'bill' : 'bills'} with spend`
              : `Last ${activeBillSeries.length} bills`}
          </p>
        </div>

        <div className="panel !p-5 sm:col-span-2 lg:col-span-1">
          <div className="mb-5 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Average transaction</span>
            <span className="summary-icon">
              <ReceiptText size={17} />
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <span className="font-mono text-[26px] font-medium tracking-tight sm:text-[30px]">
              {formatMoney(averageTicket, currency)}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {activeTotal} {activeTotal === 1 ? 'transaction' : 'transactions'} · {periodLabel}
          </p>
        </div>
      </div>

      <div
        className={`mb-5 grid gap-5 transition-opacity lg:grid-cols-2 ${isFiltering || isPending ? 'opacity-70' : ''}`}
      >
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">Bill evolution</h2>
              <p className="panel-subtitle">Spending across billing cycles</p>
            </div>
            <span className="panel-kicker">LAST {activeBillSeries.length} BILLS</span>
          </div>
          <CardBillTrendChart data={activeBillSeries} currency={currency} />
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2 className="panel-title">Top categories</h2>
              <p className="panel-subtitle">Spending distribution · {periodLabel}</p>
            </div>
            <span className="panel-kicker inline-flex items-center gap-1">
              <CreditCard size={12} />
              {activeTopCategories.length} {activeTopCategories.length === 1 ? 'CATEGORY' : 'CATEGORIES'}
            </span>
          </div>
          <CardTopCategoriesChart data={activeTopCategories} currency={currency} periodLabel={periodLabel} />
        </section>
      </div>

      <div className={`panel !p-0 transition-opacity ${isFiltering || isPending ? 'opacity-70' : ''}`}>
        <div className="space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <label className="search-box">
              <Search size={16} />
              <input
                aria-label="Search card transactions"
                placeholder="Search transactions"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <SingleCombobox
                label="Bill"
                placeholder="Select bill"
                searchPlaceholder="Search bill..."
                value={activeBill}
                options={billOptions}
                triggerClassName="w-[180px]"
                popupClassName="w-[210px]"
                onChange={(value) => {
                  const nextBill = !value || value === currentBill ? null : value
                  void setParams({ bill: nextBill, page: null })
                }}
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
                  setSelectedCategoryIds([])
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
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={isExporting}
                className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-60"
              >
                <Download size={13} />
                {isExporting ? 'Exporting…' : 'Export CSV'}
              </button>
            </div>
          </div>

          {selectedCategories.length > 0 && (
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
            </div>
          )}
        </div>

        {activeTransactions.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            No transactions match the selected bill and filters.
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <TransactionTable transactions={activeTransactions} currency={currency} renderActions={renderActions} />
            </div>
            <div className="p-4 md:hidden">
              <MobileTransactionList
                transactions={activeTransactions}
                currency={currency}
                renderActions={renderActions}
              />
            </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
          <span className="text-xs text-muted-foreground">
            {activeTotal ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, activeTotal)} of {activeTotal}{' '}
            transactions
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="page-button"
              aria-label="Previous page"
              onClick={() => void setParams({ page: page - 1 <= 1 ? null : page - 1 })}
              disabled={page <= 1 || isPending || isFiltering}
            >
              <ArrowLeft size={15} />
            </button>
            <span className="px-1 text-xs text-muted-foreground">
              {page} / {pageCount}
            </span>
            <button
              type="button"
              className="page-button"
              aria-label="Next page"
              onClick={() => void setParams({ page: Math.min(pageCount, page + 1) })}
              disabled={page >= pageCount || isPending || isFiltering}
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {dialogOpen && (
        <CardTransactionDialog
          categories={categories}
          cards={cards}
          defaultCardId={card.id}
          currency={currency}
          initial={selected}
          pending={isPending}
          error={error}
          onClose={() => {
            setDialogOpen(false)
            setSelected(null)
            setError('')
          }}
          onSubmit={handleSubmit}
        />
      )}
    </>
  )
}

function CardTransactionDialog({
  categories,
  cards,
  defaultCardId,
  currency,
  initial,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  categories: CategoryListItem[]
  cards: CardListItem[]
  defaultCardId: string
  currency: string
  initial: Transaction | null
  pending: boolean
  error: string
  onClose: () => void
  onSubmit: (formData: FormData) => void
}) {
  const [txType, setTxType] = useState<'income' | 'expense'>(initial?.type ?? 'expense')
  const matchingCategories = useMemo(() => categories.filter((c) => c.type === txType), [categories, txType])
  const categoryItems = useMemo(
    () => matchingCategories.map((item) => ({ value: item.id, label: item.name })),
    [matchingCategories],
  )
  const paymentItems = useMemo(
    () => [{ value: 'account', label: 'Account' }, ...cards.map((c) => ({ value: c.id, label: c.name }))],
    [cards],
  )
  const defaultCategoryId =
    matchingCategories.find((c) => c.id === initial?.categoryId)?.id ?? matchingCategories[0]?.id ?? ''

  return (
    <div className="dialog-backdrop">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-transaction-title"
        className="dialog-card relative z-10"
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="card-transaction-title" className="text-lg font-semibold">
              {initial ? 'Edit transaction' : 'New card transaction'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {initial ? 'Update this ledger entry.' : 'Add an entry to this card.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        {error && (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}
        <form action={onSubmit} className="flex flex-col gap-4">
          <div className="form-grid">
            <label className="form-field sm:col-span-2">
              <span>Description</span>
              <input
                name="description"
                placeholder="e.g. Weekly groceries"
                defaultValue={initial?.description}
                required
                maxLength={80}
              />
            </label>
            <label className="form-field">
              <span>Date</span>
              <input
                name="date"
                type="date"
                defaultValue={initial?.date ?? new Date().toISOString().slice(0, 10)}
                required
              />
            </label>
            <label className="form-field">
              <span>Amount ({currency})</span>
              <input
                name="value"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                defaultValue={initial?.value}
                required
              />
            </label>
            <div className="form-field">
              <label htmlFor="card-transaction-type">Type</label>
              <Select
                name="type"
                items={TRANSACTION_TYPE_OPTIONS}
                value={txType}
                onValueChange={(value) => {
                  if (value === 'income' || value === 'expense') setTxType(value)
                }}
              >
                <SelectTrigger
                  id="card-transaction-type"
                  className="w-full bg-background text-xs data-[size=default]:h-[38px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TRANSACTION_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="form-field">
              <label htmlFor="card-transaction-category">Category</label>
              <Select
                key={txType}
                name="categoryId"
                items={categoryItems}
                defaultValue={defaultCategoryId || undefined}
                required
              >
                <SelectTrigger
                  id="card-transaction-category"
                  className="w-full bg-background text-xs data-[size=default]:h-[38px]"
                >
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {categoryItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="form-field sm:col-span-2">
              <label htmlFor="card-transaction-payment">Payment method</label>
              <Select name="cardId" items={paymentItems} defaultValue={initial?.cardId ?? defaultCardId}>
                <SelectTrigger
                  id="card-transaction-payment"
                  className="w-full bg-background text-xs data-[size=default]:h-[38px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {paymentItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            Amounts are stored as integer cents and converted for display in your currency.
          </p>
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" className="button-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button-primary" disabled={pending}>
              <Plus size={15} />
              {initial ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
