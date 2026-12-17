'use client'

import { ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Check, Pencil, Plus, X } from 'lucide-react'
import { useQueryState } from 'nuqs'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { TransactionsFilterBar } from '@/components/finance/finance-filters'
import { formatMonthLabel } from '@/components/finance/format'
import { PageHeading } from '@/components/finance/page-heading'
import { computePercentChange, SummaryCard } from '@/components/finance/summary-card'
import { MobileTransactionList, TransactionTable } from '@/components/finance/transaction-table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  createTransaction,
  deleteTransaction,
  exportTransactionsCsv,
  type FilteredTransactionsResult,
  getFilteredTransactions,
  updateTransaction,
} from '@/lib/actions/transactions'
import { downloadTextFile } from '@/lib/csv/download'
import { transactionsParsers } from '@/lib/search-params'
import type {
  CardListItem,
  CategoryListItem,
  Transaction,
  TransactionDateBounds,
  TransactionSummary,
} from '@/modules/finance/types'

const TRANSACTION_TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const

type UrlTransactionFilters = {
  year?: string
  month?: string
  type?: 'income' | 'expense'
  search?: string
}

export function TransactionsClient({
  transactions,
  total,
  initialSummary,
  initialPreviousSummary,
  urlFilters,
  page,
  pageSize,
  currency,
  categories,
  cards,
  dateBounds,
}: {
  transactions: Transaction[]
  total: number
  initialSummary: TransactionSummary
  initialPreviousSummary: TransactionSummary | null
  urlFilters: UrlTransactionFilters
  page: number
  pageSize: number
  currency: string
  categories: CategoryListItem[]
  cards: CardListItem[]
  dateBounds: TransactionDateBounds
}) {
  const [isPending, startTransition] = useTransition()
  const [, setPage] = useQueryState('page', transactionsParsers.page.withOptions({ shallow: false, startTransition }))
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([])
  const [filteredData, setFilteredData] = useState<FilteredTransactionsResult | null>(null)
  const [isFiltering, setIsFiltering] = useState(false)
  const requestSeqRef = useRef(0)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [selected, setSelected] = useState<Transaction | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [isExporting, setIsExporting] = useState(false)

  const hasLocalFilters = selectedCategoryIds.length > 0 || selectedCardIds.length > 0

  async function handleExportCsv() {
    setIsExporting(true)
    setError('')
    try {
      const result = await exportTransactionsCsv({
        year: urlFilters.year,
        month: urlFilters.month,
        type: urlFilters.type,
        search: urlFilters.search,
        categoryIds: selectedCategoryIds.length ? selectedCategoryIds : undefined,
        cardIds: selectedCardIds.length ? selectedCardIds : undefined,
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

  const fetchFiltered = useCallback(
    async (categoryIds: string[], cardIds: string[], targetPage: number) => {
      const seq = ++requestSeqRef.current
      setIsFiltering(true)
      try {
        const result = await getFilteredTransactions({
          year: urlFilters.year,
          month: urlFilters.month,
          type: urlFilters.type,
          search: urlFilters.search,
          categoryIds,
          cardIds,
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
    [urlFilters.year, urlFilters.month, urlFilters.type, urlFilters.search, pageSize],
  )

  useEffect(() => {
    if (!hasLocalFilters) {
      requestSeqRef.current += 1
      setFilteredData(null)
      setIsFiltering(false)
      return
    }
    void fetchFiltered(selectedCategoryIds, selectedCardIds, page)
  }, [hasLocalFilters, selectedCategoryIds, selectedCardIds, page, fetchFiltered])

  const activeTransactions = hasLocalFilters && filteredData ? filteredData.items : transactions
  const activeTotal = hasLocalFilters && filteredData ? filteredData.total : total
  const activeSummary = hasLocalFilters && filteredData ? filteredData.summary : initialSummary
  const activePreviousSummary = hasLocalFilters && filteredData ? filteredData.previousSummary : initialPreviousSummary

  const pageCount = Math.max(1, Math.ceil(activeTotal / pageSize))

  const periodLabel = urlFilters.month
    ? formatMonthLabel(urlFilters.month)
    : urlFilters.year
      ? urlFilters.year
      : 'All time'

  const incomeChange = activePreviousSummary
    ? computePercentChange(activeSummary.income, activePreviousSummary.income)
    : null
  const expenseChange = activePreviousSummary
    ? computePercentChange(activeSummary.expenses, activePreviousSummary.expenses)
    : null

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
      if (hasLocalFilters) {
        await fetchFiltered(selectedCategoryIds, selectedCardIds, page)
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
      if (hasLocalFilters) {
        await fetchFiltered(selectedCategoryIds, selectedCardIds, page)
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

      <PageHeading
        title="Transactions"
        subtitle="Track, search, and manage every movement."
        action={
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
        }
      />

      <div className={`mb-5 grid gap-4 transition-opacity sm:grid-cols-2 ${isFiltering ? 'opacity-70' : ''}`}>
        <SummaryCard
          currency={currency}
          label="Total income"
          value={activeSummary.income}
          icon={<ArrowDownLeft size={17} />}
          tone="income"
          period={periodLabel}
          change={incomeChange}
        />
        <SummaryCard
          currency={currency}
          label="Total expenses"
          value={activeSummary.expenses}
          icon={<ArrowUpRight size={17} />}
          tone="expense"
          period={periodLabel}
          change={expenseChange}
        />
      </div>

      <div className={`panel !p-0 transition-opacity ${isFiltering ? 'opacity-70' : ''}`}>
        <TransactionsFilterBar
          categories={categories}
          cards={cards}
          dateBounds={dateBounds}
          selectedCategoryIds={selectedCategoryIds}
          onSelectedCategoryIdsChange={setSelectedCategoryIds}
          selectedCardIds={selectedCardIds}
          onSelectedCardIdsChange={setSelectedCardIds}
          onExportCsv={() => void handleExportCsv()}
          isExporting={isExporting}
        />

        {activeTransactions.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            No transactions match the selected filters.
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
              onClick={() => void setPage(page - 1 <= 1 ? null : page - 1)}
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
              onClick={() => void setPage(Math.min(pageCount, page + 1))}
              disabled={page >= pageCount || isPending || isFiltering}
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {dialogOpen && (
        <TransactionDialog
          categories={categories}
          cards={cards}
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

function TransactionDialog({
  categories,
  cards,
  currency,
  initial,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  categories: CategoryListItem[]
  cards: CardListItem[]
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
    () => [{ value: 'account', label: 'Account' }, ...cards.map((card) => ({ value: card.id, label: card.name }))],
    [cards],
  )
  const defaultCategoryId =
    matchingCategories.find((c) => c.id === initial?.categoryId)?.id ?? matchingCategories[0]?.id ?? ''

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="transaction-title" className="dialog-card">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 id="transaction-title" className="text-lg font-semibold">
              {initial ? 'Edit transaction' : 'New transaction'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {initial ? 'Update this ledger entry.' : 'Add an entry to your ledger.'}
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
              <label htmlFor="transaction-type">Type</label>
              <Select
                name="type"
                items={TRANSACTION_TYPE_OPTIONS}
                value={txType}
                onValueChange={(value) => {
                  if (value === 'income' || value === 'expense') setTxType(value)
                }}
              >
                <SelectTrigger
                  id="transaction-type"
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
              <label htmlFor="transaction-category">Category</label>
              <Select
                key={txType}
                name="categoryId"
                items={categoryItems}
                defaultValue={defaultCategoryId || undefined}
                required
              >
                <SelectTrigger
                  id="transaction-category"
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
              <label htmlFor="transaction-payment">Payment method</label>
              <Select name="cardId" items={paymentItems} defaultValue={initial?.cardId ?? 'account'}>
                <SelectTrigger
                  id="transaction-payment"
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
