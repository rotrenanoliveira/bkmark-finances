import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import type * as React from 'react'
import { formatMoney } from '@/components/finance/format'

export function computePercentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  const pct = ((current - previous) / Math.abs(previous)) * 100
  if (!Number.isFinite(pct)) return null
  return Math.abs(pct) < 0.05 ? 0 : pct
}

export function SummaryCard({
  currency,
  label,
  value,
  icon,
  tone,
  period,
  change,
}: {
  currency: string
  label: string
  value: number
  icon: React.ReactNode
  tone: 'income' | 'expense' | 'balance'
  period: string
  change: number | null
}) {
  const pillTone =
    change === null || change === 0
      ? 'change-neutral'
      : (tone === 'expense' ? change < 0 : change > 0)
        ? 'change-positive'
        : 'change-negative'

  return (
    <div className="panel !p-5">
      <div className="mb-5 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className={`summary-icon summary-icon--${tone}`}>{icon}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <span className="font-mono text-[26px] font-medium tracking-tight sm:text-[30px]">
          {formatMoney(value, currency)}
        </span>
        {change !== null && (
          <span className={`change-pill ${pillTone}`}>
            {change > 0 && <ArrowUpRight size={12} />}
            {change < 0 && <ArrowDownLeft size={12} />}
            {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {change !== null ? `Compared to last month · ${period}` : `Period · ${period}`}
      </p>
    </div>
  )
}
