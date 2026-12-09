import type { Metadata } from 'next'
import type { SearchParams } from 'nuqs/server'
import { VaultsListClient } from '@/components/vaults/vaults-list-client'
import { requireUser } from '@/lib/auth/session'
import { vaultsSearchParamsCache } from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'

export const metadata: Metadata = {
  title: 'Vaults',
  description: 'Track your savings goals, reserve funds, and vault balances.',
}

export default async function VaultsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { archived } = await vaultsSearchParamsCache.parse(searchParams)
  const user = await requireUser()

  const [vaults, totalInVaults] = await Promise.all([
    financeService.listVaults(archived),
    financeService.totalInVaults(),
  ])

  return (
    <VaultsListClient
      vaults={vaults}
      totalInVaults={totalInVaults}
      currency={user.currency}
      includeArchived={archived}
    />
  )
}
