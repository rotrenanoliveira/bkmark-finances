import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import { CardDetailClient } from '@/components/finance/card-detail-client'
import { requireUser } from '@/lib/auth/session'
import { getBillMonthForDate, getBillWindowForMonth, getCurrentBillMonth } from '@/lib/data'
import { billMonthsBetween, cardDetailSearchParamsCache, previousMonth, resolveCardBill } from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const card = await financeService.getCard(id)
  if (!card) {
    return {
      title: 'Card details',
      description: 'Inspect credit card statements, spending breakdown, and bill history.',
    }
  }
  return {
    title: card.name,
    description: `Statements, spending breakdown, and bill history for ${card.name}.`,
  }
}

const PAGE_SIZE = 25

export default async function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<SearchParams>
}) {
  const { id } = await params
  const parsed = await cardDetailSearchParamsCache.parse(searchParams)
  const [user, card] = await Promise.all([requireUser(), financeService.getCard(id)])

  if (!card) notFound()

  const currentBill = getCurrentBillMonth(card.closing, card.due)
  const activeBill = resolveCardBill(parsed.bill, currentBill)
  const page = Math.max(1, parsed.page)
  const search = parsed.q || undefined

  const billWindow = activeBill !== 'all' ? getBillWindowForMonth(card.closing, card.due, activeBill) : null
  const prevBillWindow =
    activeBill !== 'all' ? getBillWindowForMonth(card.closing, card.due, previousMonth(activeBill)) : null

  const baseFilters = {
    cardId: card.id,
    fromDate: billWindow?.startDate,
    toDate: billWindow?.endDate,
    search,
  }

  const [categories, cards, dateBounds, txPage, summary, previousSummary, billSeries, topCategories] =
    await Promise.all([
      financeService.listCategories(),
      financeService.listCards(),
      financeService.cardDateBounds(card.id),
      financeService.listTransactions({
        ...baseFilters,
        page,
        pageSize: PAGE_SIZE,
      }),
      financeService.monthlySummary(baseFilters),
      prevBillWindow
        ? financeService.monthlySummary({
            cardId: card.id,
            fromDate: prevBillWindow.startDate,
            toDate: prevBillWindow.endDate,
            search,
          })
        : Promise.resolve(null),
      financeService.cardBillSeries(card.id, {
        search,
        endBillMonth: activeBill !== 'all' && activeBill > currentBill ? activeBill : currentBill,
      }),
      financeService.categoryReport(baseFilters),
    ])

  const earliestBill = dateBounds.start ? getBillMonthForDate(card.closing, dateBounds.start) : currentBill
  const latestTxBill = dateBounds.end ? getBillMonthForDate(card.closing, dateBounds.end) : currentBill
  let startBill = currentBill
  if (earliestBill < startBill) startBill = earliestBill
  if (activeBill !== 'all' && activeBill < startBill) startBill = activeBill

  let endBill = currentBill
  if (latestTxBill > endBill) endBill = latestTxBill
  if (activeBill !== 'all' && activeBill > endBill) endBill = activeBill

  const availableBills = billMonthsBetween(startBill, endBill)

  return (
    <CardDetailClient
      card={card}
      transactions={txPage.items}
      total={txPage.total}
      initialSummary={summary}
      initialPreviousSummary={previousSummary}
      initialBillSeries={billSeries}
      initialTopCategories={topCategories}
      activeBill={activeBill}
      currentBill={currentBill}
      billWindow={billWindow}
      availableBills={availableBills}
      search={parsed.q}
      page={page}
      pageSize={PAGE_SIZE}
      currency={user.currency}
      categories={categories}
      cards={cards}
    />
  )
}
