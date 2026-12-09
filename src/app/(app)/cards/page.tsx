import type { Metadata } from 'next'
import { CardsClient } from '@/components/finance/cards-client'
import { requireUser } from '@/lib/auth/session'
import { financeService } from '@/modules/finance/finance-service'

export const metadata: Metadata = {
  title: 'Cards',
  description: 'Manage your credit cards, limits, closing dates, and upcoming bills.',
}

export default async function CardsPage() {
  const [user, cards] = await Promise.all([requireUser(), financeService.upcomingCardBills()])
  return <CardsClient cards={cards} currency={user.currency} />
}
