/** Convert a decimal money amount (UI) to integer cents. */
export function toCents(value: number): number {
  return Math.round(value * 100)
}

/** Convert integer cents (DB) to decimal for UI rendering. */
export function fromCents(cents: number): number {
  return cents / 100
}

export function formatMoney(centsOrDecimal: number, currency: string, asCents = false): string {
  const value = asCents ? fromCents(centsOrDecimal) : centsOrDecimal
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value)
}
