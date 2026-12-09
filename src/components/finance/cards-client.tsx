'use client'

import { ArrowUpRight, Check, CreditCard, Pencil, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { formatMoney } from '@/components/finance/format'
import { PageHeading } from '@/components/finance/page-heading'
import { createCard, deleteCard, updateCard } from '@/lib/actions/cards'
import type { CardListItem } from '@/modules/finance/types'

export function CardsClient({ cards, currency }: { cards: CardListItem[]; currency: string }) {
  const [pending, startTransition] = useTransition()
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [closing, setClosing] = useState('12')
  const [due, setDue] = useState('19')
  const [editingId, setEditingId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    setError('')
    const payload = {
      id: editingId || undefined,
      description: name.trim(),
      closingDay: Number(closing),
      dueDay: Number(due),
    }

    startTransition(async () => {
      const result = editingId ? await updateCard(payload) : await createCard(payload)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setName('')
      setEditingId('')
      setFormOpen(false)
      setNotice(editingId ? 'Card updated.' : 'Card added.')
    })
  }

  function handleRemove(id: string) {
    setError('')
    startTransition(async () => {
      const result = await deleteCard(id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNotice('Card removed. Related transactions were moved to Account.')
    })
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

      <PageHeading
        title="Your cards"
        subtitle="Keep your payment methods and billing dates in one place."
        action={
          <button
            type="button"
            className="button-primary"
            onClick={() => {
              setFormOpen(!formOpen)
              setEditingId('')
              setName('')
            }}
          >
            <Plus size={16} />
            Add card
          </button>
        }
      />

      {formOpen && (
        <form onSubmit={handleSubmit} className="panel mb-5 flex flex-wrap items-end gap-3">
          <label className="form-field min-w-48 flex-1">
            <span>Card name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Visa Platinum" required />
          </label>
          <label className="form-field">
            <span>Closing day</span>
            <input
              type="number"
              min="1"
              max="31"
              value={closing}
              onChange={(e) => setClosing(e.target.value)}
              required
            />
          </label>
          <label className="form-field">
            <span>Due day</span>
            <input type="number" min="1" max="31" value={due} onChange={(e) => setDue(e.target.value)} required />
          </label>
          <button className="button-primary" type="submit" disabled={pending}>
            {editingId ? 'Save card' : 'Add card'}
          </button>
          {editingId && (
            <button
              className="button-secondary"
              type="button"
              onClick={() => {
                setEditingId('')
                setName('')
                setFormOpen(false)
              }}
            >
              Cancel
            </button>
          )}
        </form>
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <article className="panel group transition hover:border-primary/40" key={card.id}>
            <Link
              href={`/cards/${card.id}`}
              className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`View ${card.name} details and transactions`}
            >
              <div className={`finance-card ${card.color} transition group-hover:brightness-105`}>
                <div className="flex items-start justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] opacity-75">card</span>
                  <CreditCard size={20} />
                </div>
                <div className="mt-8">
                  <p className="font-mono text-lg tracking-[0.16em]">
                    •••• &nbsp;•••• &nbsp;•••• &nbsp;{card.lastFour}
                  </p>
                  <div className="mt-4 flex items-end justify-between">
                    <span className="text-sm font-medium">{card.name}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] opacity-80">
                      VIEW BILL
                      <ArrowUpRight size={12} />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
            <div className="mt-5 flex items-center justify-between">
              <Link href={`/cards/${card.id}`} className="group/bill">
                <p className="text-xs text-muted-foreground">Current bill</p>
                <p className="mt-1 font-mono text-lg font-medium group-hover/bill:text-primary">
                  {formatMoney(card.total, currency)}
                </p>
              </Link>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="subtle-icon"
                  onClick={() => {
                    setEditingId(card.id)
                    setName(card.name)
                    setClosing(String(card.closing))
                    setDue(String(card.due))
                    setFormOpen(true)
                  }}
                  aria-label={`Edit ${card.name}`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="subtle-icon"
                  disabled={pending}
                  onClick={() => handleRemove(card.id)}
                  aria-label={`Remove ${card.name}`}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <Link
              href={`/cards/${card.id}`}
              className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 transition hover:opacity-80"
            >
              <div>
                <p className="text-xs text-muted-foreground">Closing date</p>
                <p className="mt-1 text-sm font-medium">Every {card.closing}th</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Due date</p>
                <p className="mt-1 text-sm font-medium">Every {card.due}th</p>
              </div>
            </Link>
          </article>
        ))}
        {!cards.length && (
          <p className="panel text-sm text-muted-foreground">No cards yet. Add one to see its billing schedule.</p>
        )}
      </div>
    </>
  )
}
