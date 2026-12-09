import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Ellipsis,
  PiggyBank,
  Plus,
  Wallet,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { SearchParams } from 'nuqs/server'
import { Suspense } from 'react'
import { DashboardFilters } from '@/components/finance/finance-filters'
import { formatMoney, formatMonthLabel } from '@/components/finance/format'
import { PageHeading } from '@/components/finance/page-heading'
import { computePercentChange, SummaryCard } from '@/components/finance/summary-card'
import { MobileTransactionList, TransactionTable } from '@/components/finance/transaction-table'
import { CategoryChart, MonthlyChart, PaymentChart } from '@/components/finance-charts'
import { requireUser } from '@/lib/auth/session'
import { dashboardSearchParamsCache, previousMonth, resolveMonth } from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'
import type { TransactionFilters } from '@/modules/finance/types'

export const metadata: Metadata = {
  title: 'Overview',
  description: 'Monthly overview of your income, spending, vaults, and recent transactions.',
}

const ISO_MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

async function SummaryGrid({
  filters,
  currency,
  month,
}: {
  filters: TransactionFilters
  currency: string
  month: string
}) {
  const prevMonth = filters.month && ISO_MONTH_RE.test(filters.month) ? previousMonth(filters.month) : null

  const [summary, previousSummary, totalInVaults, activeVaultCount] = await Promise.all([
    financeService.monthlySummary(filters),
    prevMonth ? financeService.monthlySummary({ ...filters, month: prevMonth }) : Promise.resolve(null),
    financeService.totalInVaults(),
    financeService.activeVaultCount(),
  ])
  const monthLabel = formatMonthLabel(month)
  const netBalance = summary.income - summary.expenses
  const previousNetBalance = previousSummary ? previousSummary.income - previousSummary.expenses : null

  const incomeChange = previousSummary ? computePercentChange(summary.income, previousSummary.income) : null
  const expenseChange = previousSummary ? computePercentChange(summary.expenses, previousSummary.expenses) : null
  const balanceChange = previousNetBalance !== null ? computePercentChange(netBalance, previousNetBalance) : null

  return (
    <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard
        currency={currency}
        label="Total income"
        value={summary.income}
        icon={<ArrowDownLeft size={17} />}
        tone="income"
        period={monthLabel}
        change={incomeChange}
      />
      <SummaryCard
        currency={currency}
        label="Total expenses"
        value={summary.expenses}
        icon={<ArrowUpRight size={17} />}
        tone="expense"
        period={monthLabel}
        change={expenseChange}
      />
      <SummaryCard
        currency={currency}
        label="Net balance"
        value={netBalance}
        icon={<Wallet size={17} />}
        tone="balance"
        period={monthLabel}
        change={balanceChange}
      />
      <Link href="/vaults" className="panel !p-5 block text-left transition hover:border-primary/40">
        <div className="mb-5 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total in vaults</span>
          <span className="summary-icon">
            <PiggyBank size={17} />
          </span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <span className="font-mono text-[26px] font-medium tracking-tight sm:text-[30px]">
            {formatMoney(totalInVaults, currency)}
          </span>
          <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-medium text-muted-foreground">
            {activeVaultCount} vault{activeVaultCount === 1 ? '' : 's'}
          </span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Separate from your account balance.</p>
      </Link>
    </div>
  )
}

function SummaryGridSkeleton() {
  return (
    <div className="mb-5 grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="h-36 rounded-2xl bg-muted" />
      <div className="h-36 rounded-2xl bg-muted" />
      <div className="h-36 rounded-2xl bg-muted" />
      <div className="h-36 rounded-2xl bg-muted" />
    </div>
  )
}

async function DashboardBody({ filters, currency }: { filters: TransactionFilters; currency: string }) {
  const [monthly, categoryTotals, methodTotals, upcomingCards, recentPage] = await Promise.all([
    financeService.monthlySeries(),
    financeService.expensesByCategory(filters),
    financeService.spendingByPaymentMethod(filters),
    financeService.upcomingCardBills(),
    financeService.listTransactions({ ...filters, page: 1, pageSize: 5 }),
  ])

  return (
    <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Income & expenses</h2>
            <p className="panel-subtitle">Your cash flow over the past 12 months</p>
          </div>
          <span className="subtle-icon" aria-hidden="true">
            <Ellipsis size={18} />
          </span>
        </div>
        <div className="mb-2 flex gap-5 text-xs">
          <span className="flex items-center gap-2 text-muted-foreground">
            <i className="legend-dot bg-chart-1" />
            Income
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            <i className="legend-dot bg-chart-2" />
            Expenses
          </span>
        </div>
        <MonthlyChart data={monthly} currency={currency} />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Spending by category</h2>
            <p className="panel-subtitle">Top 5 categories this month</p>
          </div>
          <Link
            className="text-xs font-medium text-primary"
            href={
              filters.month ? `/reports/categories?from=${filters.month}&to=${filters.month}` : '/reports/categories'
            }
          >
            Full report <ArrowRight size={13} className="ml-1 inline" />
          </Link>
        </div>
        {categoryTotals.length ? (
          <CategoryChart data={categoryTotals.slice(0, 5)} currency={currency} />
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">No spending matches these filters.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Payment methods</h2>
            <p className="panel-subtitle">Spending across cards and account</p>
          </div>
          <span className="panel-kicker">THIS MONTH</span>
        </div>
        {methodTotals.length ? (
          <PaymentChart data={methodTotals} currency={currency} />
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">No payment activity for this selection.</p>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Upcoming card bills</h2>
            <p className="panel-subtitle">Your next payment dates</p>
          </div>
          <Link className="text-xs font-medium text-primary" href="/cards">
            All cards <ArrowRight size={13} className="ml-1 inline" />
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          {upcomingCards.map((card) => (
            <Link
              key={card.id}
              href={`/cards/${card.id}`}
              className="bill-row transition hover:border-primary/40 hover:bg-muted/40"
            >
              <span className={`card-chip ${card.color}`}>
                <CreditCard size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">{card.name}</p>
                  <span className="text-[11px] text-muted-foreground">•• {card.lastFour}</span>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CalendarDays size={12} />
                  Closes {card.closing}th · Due {card.due}th
                </p>
              </div>
              <p className="font-mono text-sm font-medium">{formatMoney(card.total, currency)}</p>
            </Link>
          ))}
          {!upcomingCards.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">No cards configured yet.</p>
          )}
        </div>
        <div className="mt-4 rounded-lg bg-muted/70 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
          Bill totals use each card&apos;s closing day: purchases after closing roll into the next bill.
        </div>
      </section>

      <section className="panel xl:col-span-2">
        <div className="panel-heading">
          <div>
            <h2 className="panel-title">Recent transactions</h2>
            <p className="panel-subtitle">Your latest activity across all accounts</p>
          </div>
          <Link href="/transactions" className="text-xs font-medium text-primary">
            View all <ArrowRight size={13} className="ml-1 inline" />
          </Link>
        </div>
        {recentPage.items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No transactions match these filters.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <TransactionTable transactions={recentPage.items} currency={currency} compact />
            </div>
            <div className="md:hidden">
              <MobileTransactionList transactions={recentPage.items} currency={currency} />
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function DashboardBodySkeleton() {
  return (
    <div className="grid animate-pulse gap-5 xl:grid-cols-[1.55fr_1fr]">
      <div className="h-80 rounded-2xl bg-muted" />
      <div className="h-80 rounded-2xl bg-muted" />
      <div className="h-72 rounded-2xl bg-muted" />
      <div className="h-72 rounded-2xl bg-muted" />
    </div>
  )
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const parsed = await dashboardSearchParamsCache.parse(searchParams)
  const month = resolveMonth(parsed.month)

  const filters: TransactionFilters = {
    month,
    type: parsed.type ?? undefined,
  }

  const user = await requireUser()

  const filterKey = JSON.stringify(filters)

  return (
    <>
      <PageHeading
        title={`Good morning, ${user.name.split(' ')[0] ?? 'there'}`}
        subtitle="Here’s what’s happening with your money."
        action={
          <Link className="button-primary" href="/transactions">
            <Plus size={16} />
            New transaction
          </Link>
        }
      />

      <DashboardFilters initialMonth={month} />

      <Suspense key={`summary-${filterKey}`} fallback={<SummaryGridSkeleton />}>
        <SummaryGrid filters={filters} currency={user.currency} month={month} />
      </Suspense>

      <Suspense key={`body-${filterKey}`} fallback={<DashboardBodySkeleton />}>
        <DashboardBody filters={filters} currency={user.currency} />
      </Suspense>
    </>
  )
}
