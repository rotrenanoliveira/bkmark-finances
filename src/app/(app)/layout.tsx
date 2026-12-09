import { AppShell } from '@/components/app-shell'
import { requireUser } from '@/lib/auth/session'
import { financeService } from '@/modules/finance/finance-service'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const transactionCount = await financeService.countTransactions()

  return (
    <AppShell user={user} transactionCount={transactionCount}>
      {children}
    </AppShell>
  )
}
