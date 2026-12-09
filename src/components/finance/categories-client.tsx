'use client'

import { Check, Plus, Settings, X } from 'lucide-react'
import { useState, useTransition } from 'react'
import { PageHeading } from '@/components/finance/page-heading'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createCategory, deleteCategory, updateCategory } from '@/lib/actions/categories'
import type { CategoryListItem } from '@/modules/finance/types'

const CATEGORY_TYPE_OPTIONS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const

export function CategoriesClient({ categories }: { categories: CategoryListItem[] }) {
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [color, setColor] = useState('#5f8a70')
  const [editingId, setEditingId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const cleaned = name.trim()
    if (!cleaned) return
    setError('')
    const payload = {
      id: editingId || undefined,
      name: cleaned,
      type: kind,
      color,
    }

    startTransition(async () => {
      const result = editingId ? await updateCategory(payload) : await createCategory(payload)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setName('')
      setEditingId('')
      setNotice(editingId ? 'Category updated.' : 'Category added.')
    })
  }

  function handleDelete(item: CategoryListItem) {
    setError('')
    startTransition(async () => {
      const result = await deleteCategory(item.id)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNotice(`${item.name} removed.`)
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

      <PageHeading title="Categories" subtitle="Organize spending and income around what matters to you." />

      <form className="panel mb-6 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={handleSubmit}>
        <label className="form-field flex-1">
          <span>Category name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Travel" required />
        </label>
        <div className="form-field">
          <label htmlFor="category-type">Type</label>
          <Select
            items={CATEGORY_TYPE_OPTIONS}
            value={kind}
            onValueChange={(value) => {
              if (value === 'expense' || value === 'income') setKind(value)
            }}
          >
            <SelectTrigger
              id="category-type"
              className="w-full min-w-[130px] bg-background text-xs data-[size=default]:h-[38px]"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="form-field">
          <span>Color</span>
          <input
            className="color-input"
            aria-label="Category color"
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </label>
        <button className="button-primary" type="submit" disabled={pending}>
          <Plus size={15} />
          {editingId ? 'Save category' : 'Add category'}
        </button>
        {editingId && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              setEditingId('')
              setName('')
            }}
          >
            Cancel
          </button>
        )}
      </form>

      <div className="grid gap-5 md:grid-cols-2">
        {(['expense', 'income'] as const).map((group) => (
          <section className="panel" key={group}>
            <div className="panel-heading">
              <div>
                <h2 className="panel-title">{group === 'expense' ? 'Expenses' : 'Income'}</h2>
                <p className="panel-subtitle">{categories.filter((item) => item.type === group).length} categories</p>
              </div>
              <span className={`type-badge ${group === 'income' ? 'type-income' : 'type-expense'}`}>{group}</span>
            </div>
            <div className="flex flex-col">
              {categories
                .filter((item) => item.type === group)
                .map((item) => (
                  <div className="category-row" key={item.id}>
                    <span className="size-3 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="flex-1 text-sm font-medium">{item.name}</span>
                    <button
                      type="button"
                      className="subtle-icon"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => {
                        setEditingId(item.id)
                        setName(item.name)
                        setKind(item.type)
                        setColor(item.color.startsWith('#') ? item.color : '#5f8a70')
                      }}
                    >
                      <Settings size={15} />
                    </button>
                    <button
                      type="button"
                      className="subtle-icon"
                      disabled={pending}
                      aria-label={`Delete ${item.name}`}
                      onClick={() => handleDelete(item)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
