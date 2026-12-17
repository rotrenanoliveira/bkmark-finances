import type { Transaction } from '@/modules/finance/types'

const CSV_HEADERS = ['Date', 'Description', 'Category', 'Payment method', 'Type', 'Value'] as const

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

function signedValue(tx: Transaction): string {
  const amount = tx.type === 'expense' ? -Math.abs(tx.value) : Math.abs(tx.value)
  return amount.toFixed(2)
}

export function transactionsToCsv(items: Transaction[]): string {
  const lines = [CSV_HEADERS.join(',')]
  for (const tx of items) {
    lines.push(
      [
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.description),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.payment),
        escapeCsvCell(tx.type),
        escapeCsvCell(signedValue(tx)),
      ].join(','),
    )
  }
  return `${lines.join('\n')}\n`
}

export function exportFilename(prefix: string, date = new Date()): string {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const safePrefix = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  return `${safePrefix || 'transactions'}-${yyyy}-${mm}-${dd}.csv`
}
