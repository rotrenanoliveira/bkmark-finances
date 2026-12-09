import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import { VaultDetailClient } from '@/components/vaults/vault-detail-client'
import { requireUser } from '@/lib/auth/session'
import { resolveMonth, vaultDetailSearchParamsCache } from '@/lib/search-params'
import { financeService } from '@/modules/finance/finance-service'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const vault = await financeService.getVault(id)
  if (!vault) {
    return {
      title: 'Vault details',
      description: 'Inspect vault balance history, contributions, and withdrawals.',
    }
  }
  return {
    title: vault.name,
    description: `Balance history, contributions, and activity for ${vault.name}.`,
  }
}

export default async function VaultDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<SearchParams>
}) {
  const { id } = await params
  const parsed = await vaultDetailSearchParamsCache.parse(searchParams)
  const user = await requireUser()

  const month = resolveMonth(parsed.month)
  const page = Math.max(1, parsed.page)
  const pageSize = 10

  const vault = await financeService.getVault(id)
  if (!vault) notFound()

  const [history, txPage] = await Promise.all([
    financeService.vaultBalanceHistory(id),
    financeService.listVaultTransactions(id, { month, page, pageSize }),
  ])

  return (
    <VaultDetailClient
      vault={vault}
      currency={user.currency}
      history={history}
      transactions={txPage.items}
      totalTransactions={txPage.total}
      month={month}
      page={page}
      pageSize={pageSize}
    />
  )
}
