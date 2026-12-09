'use client'

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { VaultBalanceHistoryPoint } from '@/modules/finance/types'

const money = (value: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)

const formatAxisDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export function VaultBalanceChart({ data, currency }: { data: VaultBalanceHistoryPoint[]; currency: string }) {
  if (!data.length) {
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        No balance history yet. Add a deposit to start tracking.
      </p>
    )
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis
            dataKey="timestamp"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            tickFormatter={formatAxisDate}
            dy={8}
          />
          <YAxis
            domain={[0, 'auto']}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
            tickFormatter={(v) => `${Number(v) / 1000}k`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const point = payload[0].payload as VaultBalanceHistoryPoint
              return (
                <div
                  className="rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-sm"
                  style={{ fontSize: 12 }}
                >
                  <p className="text-muted-foreground">{formatAxisDate(point.timestamp)}</p>
                  <p className="mt-1 font-mono font-medium">{money(point.balance, currency)}</p>
                  {point.description && <p className="mt-1 text-muted-foreground">{point.description}</p>}
                </div>
              )
            }}
          />
          <Line
            type="stepAfter"
            dataKey="balance"
            name="Balance"
            stroke="var(--chart-1)"
            strokeWidth={2}
            dot={{ r: 3.5, fill: 'var(--chart-1)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
