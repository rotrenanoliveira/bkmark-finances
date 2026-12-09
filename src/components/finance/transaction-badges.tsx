import { Badge } from '@/components/ui/badge'
import type { Transaction } from '@/modules/finance/types'

export function CategoryBadge({ item }: { item: Pick<Transaction, 'category' | 'categoryColor'> }) {
  return (
    <Badge variant="secondary" className="category-badge">
      <i style={{ backgroundColor: item.categoryColor }} />
      {item.category}
    </Badge>
  )
}

export function TypeBadge({ type }: { type: Transaction['type'] }) {
  return (
    <Badge variant="secondary" className={`type-badge ${type === 'income' ? 'type-income' : 'type-expense'}`}>
      {type === 'income' ? 'Income' : 'Expense'}
    </Badge>
  )
}
