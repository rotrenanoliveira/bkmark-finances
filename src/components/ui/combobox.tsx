'use client'

import { Popover } from '@base-ui/react/popover'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export type ComboboxOption = {
  value: string
  label: string
  keywords?: string
  color?: string
}

export function SingleCombobox({
  label,
  placeholder,
  searchPlaceholder,
  emptyText = 'No results found.',
  value,
  options,
  onChange,
  triggerClassName,
  popupClassName,
}: {
  label: string
  placeholder: string
  searchPlaceholder: string
  emptyText?: string
  value: string
  options: ComboboxOption[]
  onChange: (value: string) => void
  triggerClassName?: string
  popupClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedOption = useMemo(() => options.find((o) => o.value === value), [options, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || (o.keywords?.toLowerCase().includes(q) ?? false))
  }, [options, query])

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
    >
      <Popover.Trigger
        aria-label={label}
        className={cn(
          'flex h-8 w-[180px] items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 text-xs transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          triggerClassName,
        )}
      >
        <span className={`truncate ${selectedOption && value ? 'text-foreground' : 'text-muted-foreground'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" sideOffset={4} align="start" className="z-50">
          <Popover.Popup
            initialFocus={inputRef}
            className={cn(
              'w-[220px] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-md outline-none',
              popupClassName,
            )}
          >
            <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
            <div className="max-h-60 overflow-y-auto p-1">
              {filtered.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-muted-foreground">{emptyText}</p>
              ) : (
                filtered.map((option) => {
                  const selected = option.value === value
                  return (
                    <button
                      key={option.value || '__all__'}
                      type="button"
                      onClick={() => {
                        onChange(option.value)
                        setOpen(false)
                        setQuery('')
                      }}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground ${
                        selected ? 'bg-accent/60 font-medium text-foreground' : 'text-popover-foreground'
                      }`}
                    >
                      {option.color && (
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />
                      )}
                      <span className="truncate">{option.label}</span>
                      {selected && <Check className="ml-auto size-3.5 shrink-0 text-primary" />}
                    </button>
                  )
                })
              )}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function MultiCombobox({
  label,
  placeholder,
  searchPlaceholder,
  emptyText = 'No results found.',
  clearLabel = 'Show all',
  pluralLabel = 'items',
  options,
  selectedValues,
  onToggle,
  onClear,
  triggerClassName,
  popupClassName,
}: {
  label: string
  placeholder: string
  searchPlaceholder: string
  emptyText?: string
  clearLabel?: string
  pluralLabel?: string
  options: ComboboxOption[]
  selectedValues: string[]
  onToggle: (value: string) => void
  onClear: () => void
  triggerClassName?: string
  popupClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || (o.keywords?.toLowerCase().includes(q) ?? false))
  }, [options, query])

  const selectedOptions = useMemo(
    () => options.filter((o) => selectedValues.includes(o.value)),
    [options, selectedValues],
  )

  const triggerLabel =
    selectedOptions.length === 0
      ? placeholder
      : selectedOptions.length === 1
        ? selectedOptions[0].label
        : `${selectedOptions.length} ${pluralLabel} selected`

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery('')
      }}
    >
      <Popover.Trigger
        aria-label={label}
        className={cn(
          'flex h-8 min-w-[180px] max-w-[240px] items-center justify-between gap-2 rounded-lg border border-input bg-card px-2.5 text-xs transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
          triggerClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selectedOptions.length === 1 && selectedOptions[0].color && (
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: selectedOptions[0].color }} />
          )}
          <span className={`truncate ${selectedOptions.length > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
            {triggerLabel}
          </span>
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" sideOffset={4} align="start" className="z-50">
          <Popover.Popup
            initialFocus={inputRef}
            className={cn(
              'w-[260px] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-md outline-none',
              popupClassName,
            )}
          >
            <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
            <div className="max-h-64 overflow-y-auto p-1">
              {filtered.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-muted-foreground">{emptyText}</p>
              ) : (
                filtered.map((option) => {
                  const active = selectedValues.includes(option.value)
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => onToggle(option.value)}
                      className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent hover:text-accent-foreground ${
                        active ? 'bg-accent/60 font-medium text-foreground' : 'text-popover-foreground'
                      }`}
                    >
                      {option.color && (
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />
                      )}
                      <span className="truncate">{option.label}</span>
                      {active && <Check className="ml-auto size-3.5 shrink-0 text-primary" />}
                    </button>
                  )
                })
              )}
            </div>
            {selectedValues.length > 0 && (
              <div className="border-t border-border p-1">
                <button
                  type="button"
                  onClick={() => {
                    onClear()
                    setOpen(false)
                  }}
                  className="w-full rounded-md px-2 py-1.5 text-center text-xs font-medium text-primary hover:bg-accent"
                >
                  {clearLabel}
                </button>
              </div>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
