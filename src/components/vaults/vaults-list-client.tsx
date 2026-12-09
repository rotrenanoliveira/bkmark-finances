'use client'

import { Check, ChevronRight, PiggyBank, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryState } from 'nuqs'
import { useState, useTransition } from 'react'
import { vaultsParsers } from '@/lib/search-params'
import type { VaultListItem } from '@/modules/finance/types'
import { formatMoney, goalProgress } from './format'
import { VaultFormDialog } from './vault-dialogs'
import { getVaultIcon } from './vault-icons'

export function VaultsListClient({
  vaults,
  totalInVaults,
  currency,
  includeArchived,
}: {
  vaults: VaultListItem[]
  totalInVaults: number
  currency: string
  includeArchived: boolean
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [archived, setArchived] = useQueryState(
    'archived',
    vaultsParsers.archived.withOptions({ shallow: false, startTransition }),
  )
  const [createOpen, setCreateOpen] = useState(false)
  const [notice, setNotice] = useState('')

  function refresh() {
    startTransition(() => router.refresh())
  }

  function toggleArchived() {
    void setArchived(archived ? null : true)
  }

  return (
    <>
      {notice && (
        <div
          role="status"
          className="mb-5 flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm"
        >
          <span className="flex items-center gap-2">
            <Check size={16} />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notification">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2">PERSONAL FINANCE</p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-[30px]">Vaults</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            Keep goals, savings, and adjustments separate from your everyday account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              className="size-3.5 accent-[var(--primary)]"
              checked={archived ?? includeArchived}
              onChange={toggleArchived}
            />
            Show archived
          </label>
          <button type="button" className="button-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} />
            New vault
          </button>
          <div className="panel !p-4 min-w-[200px]">
            <div className="mb-2 flex items-center gap-2">
              <span className="summary-icon">
                <PiggyBank size={17} />
              </span>
              <span className="text-sm text-muted-foreground">Total in vaults</span>
            </div>
            <p className="font-mono text-[22px] font-medium tracking-tight">{formatMoney(totalInVaults, currency)}</p>
          </div>
        </div>
      </div>

      {vaults.length === 0 ? (
        <div className="panel flex flex-col items-center justify-center gap-3 py-16 text-center">
          <span className="summary-icon">
            <PiggyBank size={20} />
          </span>
          <p className="text-sm font-medium">No vaults yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create a vault to keep savings and goals separate from your everyday balance.
          </p>
          <button type="button" className="button-primary mt-2" onClick={() => setCreateOpen(true)}>
            <Plus size={16} />
            New vault
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {vaults.map((vault) => {
            const Icon = getVaultIcon(vault.icon)
            const progress = goalProgress(vault.balance, vault.target)
            const barWidth = progress == null ? 0 : Math.min(100, progress)
            return (
              <Link
                key={vault.id}
                href={`/vaults/${vault.id}`}
                className="panel group relative block transition hover:border-primary/40"
              >
                <div className="mb-5 flex items-start justify-between">
                  <span
                    className="inline-flex size-11 items-center justify-center rounded-xl text-primary-foreground"
                    style={{ backgroundColor: vault.color || 'var(--primary)' }}
                  >
                    <Icon size={20} />
                  </span>
                  <span className="subtle-icon text-muted-foreground group-hover:text-foreground">
                    <ChevronRight size={18} />
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold tracking-tight">{vault.name}</h2>
                  {vault.archivedAt && (
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">Archived</span>
                  )}
                </div>
                <p className="mt-2 font-mono text-[26px] font-medium tracking-tight">
                  {formatMoney(vault.balance, currency)}
                </p>
                {vault.target != null && progress != null && (
                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Goal</span>
                      <span className="font-mono">
                        {formatMoney(vault.target, currency)} · {Math.round(progress)}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${barWidth}%` }} />
                    </div>
                  </div>
                )}
                <p className="mt-4 text-xs text-muted-foreground">
                  {vault.transactionCount} transaction{vault.transactionCount === 1 ? '' : 's'}
                </p>
              </Link>
            )
          })}
        </div>
      )}

      {createOpen && (
        <VaultFormDialog
          currency={currency}
          onClose={() => setCreateOpen(false)}
          onDone={(message) => {
            setNotice(message)
            refresh()
          }}
        />
      )}
    </>
  )
}
