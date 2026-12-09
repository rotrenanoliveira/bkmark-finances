'use client'

import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  archiveVault,
  createVault,
  createVaultTransaction,
  deleteVaultTransaction,
  updateVault,
  updateVaultBalance,
  updateVaultTransaction,
} from '@/lib/actions/vaults'
import type { VaultListItem, VaultTransactionItem } from '@/modules/finance/types'
import { formatMoney, formatSignedMoney, todayIso } from './format'
import { VAULT_ICON_OPTIONS } from './vault-icons'

function DialogShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: same dismiss-backdrop pattern as TransactionDialog
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="vault-dialog-title" className="dialog-card">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h2 id="vault-dialog-title" className="text-base font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="icon-button" aria-label="Close dialog">
            <X size={16} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function VaultFormDialog({
  currency,
  initial,
  onClose,
  onDone,
}: {
  currency: string
  initial?: VaultListItem | null
  onClose: () => void
  onDone: (message: string) => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const editing = Boolean(initial)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    const targetRaw = String(formData.get('target') ?? '').trim()
    const initialRaw = String(formData.get('initialBalance') ?? '').trim()
    const payload = {
      id: initial?.id,
      name: String(formData.get('name') ?? ''),
      color: String(formData.get('color') ?? '#09b96d'),
      icon: String(formData.get('icon') ?? '') || null,
      target: targetRaw ? Number(targetRaw) : null,
      initialBalance: !editing && initialRaw ? Number(initialRaw) : undefined,
    }
    const result = editing ? await updateVault(payload) : await createVault(payload)
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onDone(editing ? 'Vault updated.' : 'Vault created.')
    onClose()
  }

  return (
    <DialogShell title={editing ? 'Edit vault' : 'New vault'} onClose={onClose}>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="form-field sm:col-span-2">
          <span>Name</span>
          <input name="name" defaultValue={initial?.name ?? ''} placeholder="e.g. Japan trip" required />
        </label>
        <label className="form-field">
          <span>Color</span>
          <input
            className="color-input"
            type="color"
            name="color"
            defaultValue={initial?.color ?? '#09b96d'}
            aria-label="Vault color"
          />
        </label>
        <div className="form-field">
          <label htmlFor="vault-icon">Icon</label>
          <Select name="icon" items={VAULT_ICON_OPTIONS} defaultValue={initial?.icon ?? 'piggy-bank'}>
            <SelectTrigger id="vault-icon" className="w-full bg-background text-xs data-[size=default]:h-[38px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VAULT_ICON_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <option.Icon className="size-3.5 text-muted-foreground" />
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="form-field">
          <span>Goal amount (optional)</span>
          <input
            type="number"
            name="target"
            min="0"
            step="0.01"
            defaultValue={initial?.target ?? ''}
            placeholder="12000"
          />
        </label>
        {!editing && (
          <label className="form-field">
            <span>Initial balance (optional)</span>
            <input type="number" name="initialBalance" min="0" step="0.01" placeholder="0.00" />
          </label>
        )}
        {error && <p className="sm:col-span-2 text-sm text-destructive">{error}</p>}
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={pending}>
            {editing ? 'Save vault' : 'Create vault'}
          </button>
        </div>
        <p className="sm:col-span-2 text-xs text-muted-foreground">
          Vault balances stay separate from your account. Currency: {currency}.
        </p>
      </form>
    </DialogShell>
  )
}

export function VaultMoveDialog({
  vaultId,
  currency,
  balance,
  mode,
  onClose,
  onDone,
}: {
  vaultId: string
  currency: string
  balance: number
  mode: 'deposit' | 'withdrawal'
  onClose: () => void
  onDone: (message: string) => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    const result = await createVaultTransaction({
      vaultId,
      date: String(formData.get('date')),
      type: mode,
      value: Number(formData.get('value')),
      description: String(formData.get('description') ?? '').trim() || null,
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onDone(mode === 'deposit' ? 'Deposit recorded.' : 'Withdrawal recorded.')
    onClose()
  }

  return (
    <DialogShell title={mode === 'deposit' ? 'Deposit' : 'Withdraw'} onClose={onClose}>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="form-field">
          <span>Date</span>
          <input type="date" name="date" defaultValue={todayIso()} required />
        </label>
        <label className="form-field">
          <span>Value</span>
          <input
            type="number"
            name="value"
            min="0.01"
            step="0.01"
            required
            placeholder="0.00"
            max={mode === 'withdrawal' ? balance : undefined}
          />
        </label>
        <label className="form-field sm:col-span-2">
          <span>Description (optional)</span>
          <input name="description" maxLength={120} placeholder="e.g. Monthly contribution" />
        </label>
        <p className="sm:col-span-2 text-xs text-muted-foreground">
          This does not affect your account balance.
          {mode === 'withdrawal' ? ` Available: ${formatMoney(balance, currency)}.` : ''}
        </p>
        {error && <p className="sm:col-span-2 text-sm text-destructive">{error}</p>}
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={pending}>
            {mode === 'deposit' ? 'Deposit' : 'Withdraw'}
          </button>
        </div>
      </form>
    </DialogShell>
  )
}

export function UpdateBalanceDialog({
  vaultId,
  currency,
  balance,
  onClose,
  onDone,
}: {
  vaultId: string
  currency: string
  balance: number
  onClose: () => void
  onDone: (message: string) => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [newBalance, setNewBalance] = useState(String(balance.toFixed(2)))
  const diff = useMemo(() => {
    const next = Number(newBalance)
    if (Number.isNaN(next)) return null
    return Math.round((next - balance) * 100) / 100
  }, [newBalance, balance])

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    const result = await updateVaultBalance({
      vaultId,
      date: String(formData.get('date')),
      value: Number(formData.get('value')),
      description: String(formData.get('description') ?? '').trim() || null,
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onDone('Balance updated.')
    onClose()
  }

  return (
    <DialogShell title="Update balance" onClose={onClose}>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="form-field">
          <span>New balance</span>
          <input
            type="number"
            name="value"
            min="0"
            step="0.01"
            required
            value={newBalance}
            onChange={(event) => setNewBalance(event.target.value)}
          />
        </label>
        <label className="form-field">
          <span>Date</span>
          <input type="date" name="date" defaultValue={todayIso()} required />
        </label>
        <label className="form-field sm:col-span-2">
          <span>Description (optional)</span>
          <input name="description" maxLength={120} defaultValue="Balance adjustment" />
        </label>
        {diff != null && (
          <p
            className={`sm:col-span-2 text-sm font-mono ${diff > 0 ? 'text-chart-1' : diff < 0 ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            Adjustment: {diff === 0 ? formatMoney(0, currency) : formatSignedMoney(diff, 'adjustment', currency)}
          </p>
        )}
        {error && <p className="sm:col-span-2 text-sm text-destructive">{error}</p>}
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={pending || diff === 0 || diff == null}>
            Save adjustment
          </button>
        </div>
      </form>
    </DialogShell>
  )
}

export function VaultTransactionDialog({
  vaultId,
  currency,
  initial,
  onClose,
  onDone,
}: {
  vaultId: string
  currency: string
  initial: VaultTransactionItem
  onClose: () => void
  onDone: (message: string) => void
}) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    const rawValue = Number(formData.get('value'))
    const result = await updateVaultTransaction({
      id: initial.id,
      vaultId,
      date: String(formData.get('date')),
      type: initial.type,
      value: initial.type === 'adjustment' ? rawValue : Math.abs(rawValue),
      description: String(formData.get('description') ?? '').trim() || null,
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onDone('Vault transaction updated.')
    onClose()
  }

  return (
    <DialogShell title="Edit vault transaction" onClose={onClose}>
      <form onSubmit={onSubmit} className="form-grid">
        <label className="form-field">
          <span>Date</span>
          <input type="date" name="date" defaultValue={initial.date} required />
        </label>
        <label className="form-field">
          <span>Value{initial.type === 'adjustment' ? ' (signed)' : ''}</span>
          <input
            type="number"
            name="value"
            step="0.01"
            required
            defaultValue={initial.type === 'adjustment' ? initial.value : Math.abs(initial.value)}
            min={initial.type === 'adjustment' ? undefined : 0.01}
          />
        </label>
        <label className="form-field sm:col-span-2">
          <span>Description (optional)</span>
          <input name="description" maxLength={120} defaultValue={initial.description ?? ''} />
        </label>
        <p className="sm:col-span-2 text-xs text-muted-foreground">
          Type: {initial.type}. Currency: {currency}.
        </p>
        {error && <p className="sm:col-span-2 text-sm text-destructive">{error}</p>}
        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button type="button" className="button-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button-primary" disabled={pending}>
            Save
          </button>
        </div>
      </form>
    </DialogShell>
  )
}

export async function confirmDeleteVaultTransaction(
  id: string,
  onDone: (message: string) => void,
  onError: (message: string) => void,
) {
  if (!window.confirm('Delete this vault transaction? This cannot be undone.')) return
  const result = await deleteVaultTransaction(id)
  if (!result.ok) {
    onError(result.error)
    return
  }
  onDone('Vault transaction deleted.')
}

export async function confirmArchiveVault(
  id: string,
  onDone: (message: string) => void,
  onError: (message: string) => void,
) {
  if (!window.confirm('Archive this vault? It will be hidden from the default list.')) return
  const result = await archiveVault(id)
  if (!result.ok) {
    onError(result.error)
    return
  }
  onDone('Vault archived.')
}
