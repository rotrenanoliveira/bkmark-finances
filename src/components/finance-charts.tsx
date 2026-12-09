'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CardBillSeriesPoint, CategoryReportItem, FinanceData } from '@/modules/finance/types'

const money = (value: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)

export function MonthlyChart({ data, currency }: { data: FinanceData['monthly']; currency: string }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            dy={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
            tickFormatter={(v) => `${v / 1000}k`}
          />
          <Tooltip
            cursor={{ stroke: 'var(--border)', strokeDasharray: '3 4' }}
            formatter={(v) => money(Number(v), currency)}
            contentStyle={{
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--popover-foreground)',
            }}
          />
          <Line
            type="monotone"
            dataKey="income"
            name="Income"
            stroke="var(--chart-1)"
            strokeWidth={2}
            dot={{ r: 3, fill: 'var(--chart-1)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="expenses"
            name="Expenses"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={{ r: 3, fill: 'var(--chart-2)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CategoryChart({ data, currency }: { data: FinanceData['categories']; currency: string }) {
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={54}
              outerRadius={78}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => money(Number(v), currency)}
              contentStyle={{
                background: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                color: 'var(--popover-foreground)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted-foreground">This month</span>
          <span className="font-mono text-xl font-semibold">
            {money(
              data.reduce((total, item) => total + item.value, 0),
              currency,
            )}
          </span>
        </div>
      </div>
      <div className="grid w-full grid-cols-1 gap-y-3">
        {data.map((item) => (
          <div className="flex items-center gap-2" key={item.name}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="truncate text-sm text-muted-foreground">{item.name}</span>
            <span className="ml-auto font-mono text-xs">{money(item.value, currency)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PaymentChart({ data, currency }: { data: FinanceData['methods']; currency: string }) {
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 10, top: 2, bottom: 2 }}>
          <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={85}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: 'var(--muted)', stroke: 'var(--border)' }}
            formatter={(v) => money(Number(v), currency)}
            contentStyle={{
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--popover-foreground)',
            }}
          />
          <Bar dataKey="value" name="Spent" fill="var(--chart-1)" radius={[0, 6, 6, 0]} barSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CategoryReportChart({
  data,
  currency,
  periodLabel,
}: {
  data: CategoryReportItem[]
  currency: string
  periodLabel: string
}) {
  const grandTotal = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr] lg:items-start">
      <div className="flex flex-col items-center">
        <div className="relative h-72 w-72 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={86}
                outerRadius={124}
                paddingAngle={data.length > 1 ? 2 : 0}
                stroke="none"
              >
                {data.map((entry) => (
                  <Cell key={entry.id} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v) => money(Number(v), currency)}
                contentStyle={{
                  background: 'var(--popover)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  color: 'var(--popover-foreground)',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span className="text-xs text-muted-foreground">{periodLabel}</span>
            <span className="mt-0.5 font-mono text-2xl font-semibold">{money(grandTotal, currency)}</span>
            <span className="mt-0.5 text-[11px] text-muted-foreground">
              {data.length} {data.length === 1 ? 'category' : 'categories'}
            </span>
          </div>
        </div>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border">
        {data.map((item) => {
          const share = grandTotal > 0 ? (item.value / grandTotal) * 100 : 0
          return (
            <div key={item.id} className="flex items-center gap-3 px-4 py-3">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.transactionCount} {item.transactionCount === 1 ? 'transaction' : 'transactions'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-medium">{money(item.value, currency)}</p>
                <p className="font-mono text-xs text-muted-foreground">{share.toFixed(1)}%</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function CardBillTrendChart({ data, currency }: { data: CardBillSeriesPoint[]; currency: string }) {
  const hasAnySpend = data.some((point) => point.total > 0)

  if (!hasAnySpend) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        No card expenses in the last {data.length} bills.
      </p>
    )
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            dy={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 10 }}
            tickFormatter={(v) => {
              const num = Number(v)
              if (num >= 1000) return `${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k`
              return String(num)
            }}
          />
          <Tooltip
            cursor={{ stroke: 'var(--border)', strokeDasharray: '3 4' }}
            formatter={(v) => [money(Number(v), currency), 'Bill total']}
            contentStyle={{
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--popover-foreground)',
            }}
          />
          <Line
            type="monotone"
            dataKey="total"
            name="Bill total"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={{ r: 3, fill: 'var(--chart-2)', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

const MAX_PIE_CATEGORIES = 6

export function CardTopCategoriesChart({
  data,
  currency,
  periodLabel,
}: {
  data: CategoryReportItem[]
  currency: string
  periodLabel: string
}) {
  if (data.length === 0) {
    return (
      <p className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        No expenses match the selected bill and categories.
      </p>
    )
  }

  const chartItems: CategoryReportItem[] =
    data.length > MAX_PIE_CATEGORIES
      ? [
          ...data.slice(0, MAX_PIE_CATEGORIES - 1),
          {
            id: '__others__',
            name: 'Others',
            color: 'var(--muted-foreground)',
            value: data.slice(MAX_PIE_CATEGORIES - 1).reduce((sum, item) => sum + item.value, 0),
            transactionCount: data.slice(MAX_PIE_CATEGORIES - 1).reduce((sum, item) => sum + item.transactionCount, 0),
          },
        ]
      : data

  const grandTotal = chartItems.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-52 w-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartItems}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={chartItems.length > 1 ? 2 : 0}
              stroke="none"
            >
              {chartItems.map((entry) => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => money(Number(v), currency)}
              contentStyle={{
                background: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                color: 'var(--popover-foreground)',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="truncate max-w-full text-[11px] text-muted-foreground">{periodLabel}</span>
          <span className="mt-0.5 font-mono text-lg font-semibold">{money(grandTotal, currency)}</span>
        </div>
      </div>

      <div className="grid w-full grid-cols-1 gap-y-2.5">
        {chartItems.map((item) => {
          const share = grandTotal > 0 ? (item.value / grandTotal) * 100 : 0
          return (
            <div className="flex items-center gap-2.5" key={item.id}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{item.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {item.transactionCount} {item.transactionCount === 1 ? 'tx' : 'txs'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-medium">{money(item.value, currency)}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{share.toFixed(1)}%</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
