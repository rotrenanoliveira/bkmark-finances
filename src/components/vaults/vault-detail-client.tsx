'use client'

import {
  Archive,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Ellipsis,
  Pencil,
  Target,
  Wallet,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryStates } from 'nuqs'
import { useMemo, useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getRecentMonths, vaultDetailParsers } from '@/lib/search-params'
import type { VaultBalanceHistoryPoint, VaultListItem, VaultTransactionItem } from '@/modules/finance/types'
import { formatDate, formatMoney, formatSignedMoney, goalProgress } from './format'
import { VaultBalanceChart } from './vault-balance-chart'
import {
  confirmArchiveVault,
  confirmDeleteVaultTransaction,
  UpdateBalanceDialog,
  VaultFormDialog,
  VaultMoveDialog,
  VaultTransactionDialog,
} from './vault-dialogs'

type DialogState =
  | { type: 'deposit' }
  | { type: 'withdraw' }
  | { type: 'update-balance' }
  | { type: 'edit-vault' }
  | { type: 'edit-tx'; item: VaultTransactionItem }
  | null

function TypeBadge({ type }: { type: VaultTransactionItem['type'] }) {
  const label = type === 'deposit' ? 'Deposit' : type === 'withdrawal' ? 'Withdrawal' : 'Adjustment'
  const className =
    type === 'deposit'
      ? 'type-badge type-income'
      : type === 'withdrawal'
        ? 'type-badge type-expense'
        : 'type-badge bg-muted text-muted-foreground'
  return <span className={className}>{label}</span>
}

function valueClass(type: VaultTransactionItem['type'], value: number) {
  if (type === 'deposit') return 'text-chart-1'
  if (type === 'withdrawal') return 'text-destructive'
  return value >= 0 ? 'text-chart-1' : 'text-destructive'
}

export function VaultDetailClient({
  vault,
  currency,
  history,
  transactions,
  totalTransactions,
  month,
  page,
  pageSize,
}: {
  vault: VaultListItem
  currency: string
  history: VaultBalanceHistoryPoint[]
  transactions: VaultTransactionItem[]
  totalTransactions: number
  month: string
  page: number
  pageSize: number
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [, setQuery] = useQueryStates(vaultDetailParsers, { shallow: false, startTransition })
  const [dialog, setDialog] = useState<DialogState>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const progress = goalProgress(vault.balance, vault.target)
  const barWidth = progress == null ? 0 : Math.min(100, progress)
  const pageCount = Math.max(1, Math.ceil(totalTransactions / pageSize))

  const monthOptions = useMemo(
    () => getRecentMonths(12, month).map((option) => ({ value: option, label: option })),
    [month],
  )

  function refresh() {
    startTransition(() => router.refresh())
  }

  function setMonth(next: string) {
    void setQuery({ month: next, page: null })
  }

  function setPage(next: number) {
    void setQuery({ month, page: next <= 1 ? null : next })
  }

  async function onArchive() {
    setMenuOpen(false)
    await confirmArchiveVault(
      vault.id,
      (message) => {
        setNotice(message)
        startTransition(() => router.push('/vaults'))
      },
      setError,
    )
  }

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
        href="/vaults"
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={15} />
        All vaults
      </Link>

      <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="eyebrow mb-2">VAULT DETAILS</p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-[30px]">{vault.name}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Track contributions, withdrawals, and balance changes separately from your account.
          </p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2">
          <button type="button" className="button-secondary" onClick={() => setDialog({ type: 'deposit' })}>
            <ArrowDownLeft size={15} />
            Deposit
          </button>
          <button type="button" className="button-secondary" onClick={() => setDialog({ type: 'withdraw' })}>
            <ArrowUpRight size={15} />
            Withdraw
          </button>
          <button type="button" className="button-primary" onClick={() => setDialog({ type: 'update-balance' })}>
            <Pencil size={15} />
            Update balance
          </button>
          <button
            type="button"
            className="subtle-icon"
            aria-label="More vault actions"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Ellipsis size={18} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-11 z-10 min-w-[170px] rounded-xl border border-border bg-card p-1 shadow-lg">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => {
                  setMenuOpen(false)
                  setDialog({ type: 'edit-vault' })
                }}
              >
                <Pencil size={14} />
                Edit vault
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={onArchive}
              >
                <Archive size={14} />
                Archive vault
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <section className="panel !p-5">
          <div className="mb-4 flex items-center gap-3">
            <span className="summary-icon">
              <Wallet size={17} />
            </span>
            <span className="text-sm text-muted-foreground">Current balance</span>
          </div>
          <p className="font-mono text-[28px] font-medium tracking-tight">{formatMoney(vault.balance, currency)}</p>
          <p className="mt-3 text-xs text-muted-foreground">Updated from this vault&apos;s transactions only</p>
        </section>
        <section className="panel !p-5">
          {vault.target != null && progress != null ? (
            <>
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Goal progress</span>
                <span className="text-xs text-muted-foreground">{Math.round(progress)}%</span>
              </div>
              <p className="font-mono text-[28px] font-medium tracking-tight">{formatMoney(vault.target, currency)}</p>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${barWidth}%` }} />
              </div>
            </>
          ) : (
            <>
              <div className="mb-4 flex items-center gap-3">
                <span className="summary-icon">
                  <Target size={17} />
                </span>
                <span className="text-sm text-muted-foreground">Goal progress</span>
              </div>
              <p className="text-lg font-medium">No goal set</p>
              <button
                type="button"
                className="mt-4 text-sm font-medium text-primary"
                onClick={() => setDialog({ type: 'edit-vault' })}
              >
                Set a goal
              </button>
            </>
          )}
        </section>
      </div>

      <section className="panel mb-5">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Balance evolution</h2>
            <p className="panel-subtitle">Deposits, withdrawals, and adjustments over time</p>
          </div>
          <span className="panel-kicker">{history.length} ENTRIES</span>
        </div>
        <VaultBalanceChart data={history} currency={currency} />
      </section>

      <section className="panel !p-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="panel-title">Vault transactions</h2>
            <p className="panel-subtitle">These entries never change your account balance.</p>
          </div>
          <Select
            items={monthOptions}
            value={month}
            onValueChange={(value) => {
              if (value) setMonth(value)
            }}
          >
            <SelectTrigger aria-label="Month" className="bg-card text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {monthOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {transactions.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">No vault transactions for this month.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="table-head">
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th className="text-right">Value</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((item) => (
                    <tr className="table-row" key={item.id}>
                      <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(item.date)}</td>
                      <td className="text-sm font-medium">{item.description || '—'}</td>
                      <td>
                        <TypeBadge type={item.type} />
                      </td>
                      <td
                        className={`whitespace-nowrap text-right font-mono text-sm ${valueClass(item.type, item.value)}`}
                      >
                        {formatSignedMoney(item.value, item.type, currency)}
                      </td>
                      <td>
                        <div className="flex">
                          <button
                            type="button"
                            className="subtle-icon"
                            aria-label={`Edit ${item.description ?? 'transaction'}`}
                            onClick={() => setDialog({ type: 'edit-tx', item })}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="subtle-icon"
                            aria-label={`Delete ${item.description ?? 'transaction'}`}
                            onClick={() =>
                              confirmDeleteVaultTransaction(
                                item.id,
                                (message) => {
                                  setNotice(message)
                                  refresh()
                                },
                                setError,
                              )
                            }
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 p-4 md:hidden">
              {transactions.map((item) => (
                <article key={item.id} className="mobile-transaction">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.description || '—'}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(item.date)}</p>
                    </div>
                    <p className={`shrink-0 font-mono text-sm font-medium ${valueClass(item.type, item.value)}`}>
                      {formatSignedMoney(item.value, item.type, currency)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <TypeBadge type={item.type} />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="subtle-icon"
                        aria-label={`Edit ${item.description ?? 'transaction'}`}
                        onClick={() => setDialog({ type: 'edit-tx', item })}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="subtle-icon"
                        aria-label={`Delete ${item.description ?? 'transaction'}`}
                        onClick={() =>
                          confirmDeleteVaultTransaction(
                            item.id,
                            (message) => {
                              setNotice(message)
                              refresh()
                            },
                            setError,
                          )
                        }
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className="flex items-center justify-between border-t border-border px-4 py-3 sm:px-5">
          <span className="text-xs text-muted-foreground">
            {totalTransactions ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalTransactions)} of{' '}
            {totalTransactions} transactions
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="page-button"
              aria-label="Previous page"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page <= 1}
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
              onClick={() => setPage(Math.min(pageCount, page + 1))}
              disabled={page >= pageCount}
            >
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {dialog?.type === 'deposit' && (
        <VaultMoveDialog
          vaultId={vault.id}
          currency={currency}
          balance={vault.balance}
          mode="deposit"
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
      {dialog?.type === 'withdraw' && (
        <VaultMoveDialog
          vaultId={vault.id}
          currency={currency}
          balance={vault.balance}
          mode="withdrawal"
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
      {dialog?.type === 'update-balance' && (
        <UpdateBalanceDialog
          vaultId={vault.id}
          currency={currency}
          balance={vault.balance}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
      {dialog?.type === 'edit-vault' && (
        <VaultFormDialog
          currency={currency}
          initial={vault}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
      {dialog?.type === 'edit-tx' && (
        <VaultTransactionDialog
          vaultId={vault.id}
          currency={currency}
          initial={dialog.item}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
    </>
  )
}
