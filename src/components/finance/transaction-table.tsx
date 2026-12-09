import { formatDate, formatMoney } from '@/components/finance/format'
import { CategoryBadge, TypeBadge } from '@/components/finance/transaction-badges'
import type { Transaction } from '@/modules/finance/types'

export function TransactionTable({
  transactions,
  currency,
  compact,
  renderActions,
}: {
  transactions: Transaction[]
  currency: string
  compact?: boolean
  renderActions?: (item: Transaction) => React.ReactNode
}) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="table-head">
          <th>Date</th>
          <th>Description</th>
          <th>Category</th>
          <th>Payment method</th>
          <th>Type</th>
          <th className="text-right">Value</th>
          {!compact && <th className="w-12" />}
        </tr>
      </thead>
      <tbody>
        {transactions.map((item) => (
          <tr className="table-row" key={item.id}>
            <td className="whitespace-nowrap text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>{formatDate(item.date)}</span>
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                  {item.periodKey}
                </span>
              </div>
            </td>
            <td className="text-sm font-medium">{item.description}</td>
            <td>
              <CategoryBadge item={item} />
            </td>
            <td className="text-xs text-muted-foreground">{item.payment}</td>
            <td>
              <TypeBadge type={item.type} />
            </td>
            <td
              className={`whitespace-nowrap text-right font-mono text-sm ${item.type === 'income' ? 'text-chart-1' : ''}`}
            >
              {item.type === 'income' ? '+' : '−'}
              {formatMoney(item.value, currency)}
            </td>
            {!compact && <td>{renderActions?.(item)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function MobileTransactionList({
  transactions,
  currency,
  renderActions,
}: {
  transactions: Transaction[]
  currency: string
  renderActions?: (item: Transaction) => React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      {transactions.map((item) => (
        <article key={item.id} className="mobile-transaction">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{item.description}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                  {item.periodKey}
                </span>
                <span>
                  {formatDate(item.date)} · {item.payment}
                </span>
              </p>
            </div>
            <p className={`shrink-0 font-mono text-sm font-medium ${item.type === 'income' ? 'text-chart-1' : ''}`}>
              {item.type === 'income' ? '+' : '−'}
              {formatMoney(item.value, currency)}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <CategoryBadge item={item} />
            <div className="flex items-center gap-1">
              <TypeBadge type={item.type} />
              {renderActions?.(item)}
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}
