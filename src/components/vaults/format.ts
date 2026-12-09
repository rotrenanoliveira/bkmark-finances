export const formatMoney = (value: number, currency = 'BRL') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)

export const formatDate = (value: string) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

export const formatSignedMoney = (value: number, type: 'deposit' | 'withdrawal' | 'adjustment', currency = 'BRL') => {
  const absolute = formatMoney(Math.abs(value), currency)
  if (type === 'deposit') return `+${absolute}`
  if (type === 'withdrawal') return `−${absolute}`
  return value >= 0 ? `+${absolute}` : `−${formatMoney(Math.abs(value), currency)}`
}

export function goalProgress(balance: number, target: number | null): number | null {
  if (target == null || target <= 0) return null
  return (balance / target) * 100
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10)
}
