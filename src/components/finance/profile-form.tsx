'use client'

import { Check, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { updateProfile } from '@/lib/actions/profile'
import type { UserProfile } from '@/modules/finance/types'

const CURRENCY_OPTIONS = [
  { value: 'BRL', label: 'BRL — Brazilian Real (R$)' },
  { value: 'USD', label: 'USD — US Dollar ($)' },
  { value: 'EUR', label: 'EUR — Euro (€)' },
] as const

const LANGUAGE_OPTIONS = [
  { value: 'English', label: 'English' },
  { value: 'Português', label: 'Português' },
] as const

export function ProfileForm({ user }: { user: UserProfile }) {
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(user.name)
  const [currency, setCurrency] = useState(user.currency)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await updateProfile({ name, currency })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNotice('Profile saved.')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="panel">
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
      <div className="mb-5">
        <h2 className="panel-title">Profile</h2>
        <p className="panel-subtitle">Your personal details and regional preferences.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="form-field">
          <span>Full name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="form-field">
          <span>Email address</span>
          <input type="email" value={user.email} readOnly />
        </label>
        <div className="form-field">
          <label htmlFor="profile-currency">Currency</label>
          <Select
            items={CURRENCY_OPTIONS}
            value={currency}
            onValueChange={(value) => {
              if (value) setCurrency(value)
            }}
          >
            <SelectTrigger id="profile-currency" className="w-full bg-background text-xs data-[size=default]:h-[38px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCY_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="form-field">
          <label htmlFor="profile-language">Language</label>
          <Select items={LANGUAGE_OPTIONS} defaultValue="English">
            <SelectTrigger id="profile-language" className="w-full bg-background text-xs data-[size=default]:h-[38px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <button className="button-primary mt-5" type="submit" disabled={pending}>
        <Check size={15} />
        Save changes
      </button>
    </form>
  )
}
