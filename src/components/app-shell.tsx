'use client'

import {
  ArrowDownLeft,
  Bell,
  CircleHelp,
  CreditCard,
  Ellipsis,
  LayoutDashboard,
  Menu,
  PiggyBank,
  Settings,
  Tags,
  X,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import type { UserProfile } from '@/modules/finance/types'

const navItems: {
  name: 'Dashboard' | 'Transactions' | 'Cards' | 'Categories' | 'Vaults' | 'Settings'
  icon: typeof LayoutDashboard
  href: string
}[] = [
  { name: 'Dashboard', icon: LayoutDashboard, href: '/' },
  { name: 'Transactions', icon: ArrowDownLeft, href: '/transactions' },
  { name: 'Cards', icon: CreditCard, href: '/cards' },
  { name: 'Categories', icon: Tags, href: '/categories' },
  { name: 'Vaults', icon: PiggyBank, href: '/vaults' },
  { name: 'Settings', icon: Settings, href: '/settings' },
]

function isRouteActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function getBreadcrumb(pathname: string): string {
  if (pathname === '/reports/categories' || pathname.startsWith('/reports/categories/')) {
    return 'Category Report'
  }
  const match = navItems.find((item) => isRouteActive(pathname, item.href))
  return match?.name ?? 'Dashboard'
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function AppShell({
  user,
  transactionCount = 0,
  children,
}: {
  user: UserProfile
  transactionCount?: number
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [mobileNav, setMobileNav] = useState(false)
  const userInitials = initials(user.name)
  const breadcrumb = getBreadcrumb(pathname)

  const nav = (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      {navItems.map(({ name, icon: Icon, href }) => {
        const highlighted = isRouteActive(pathname, href)
        return (
          <Link
            key={name}
            href={href}
            onClick={() => setMobileNav(false)}
            className={`nav-item ${highlighted ? 'nav-active' : ''}`}
            aria-current={highlighted ? 'page' : undefined}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{name}</span>
            {name === 'Transactions' && transactionCount > 0 && (
              <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {transactionCount}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-sidebar px-5 py-6 lg:flex">
          <Link href="/" className="mb-10 flex shrink-0 items-center gap-3 px-2 text-left">
            <span>
              <Image src="icon.png" alt="Icone de uma carteira" width={40} height={40} />
            </span>
            <span className="font-semibold tracking-tight">
              finances<span className="text-primary">.</span>
            </span>
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <p className="eyebrow mb-3 px-3">WORKSPACE</p>
            {nav}
          </div>
          <div className="mt-4 flex shrink-0 flex-col gap-5">
            <Link href="/settings" className="flex items-center gap-3 rounded-xl p-2 text-left hover:bg-muted">
              <span className="avatar">{userInitials}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                <span className="block truncate text-xs text-muted-foreground">Personal account</span>
              </span>
              <Ellipsis size={18} className="text-muted-foreground" />
            </Link>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="icon-button lg:hidden"
                onClick={() => setMobileNav(!mobileNav)}
                aria-label="Open navigation"
              >
                {mobileNav ? <X size={19} /> : <Menu size={19} />}
              </button>
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden text-muted-foreground sm:inline">Workspace</span>
                <span className="hidden text-muted-foreground sm:inline">/</span>
                <span className="font-medium">{breadcrumb}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="icon-button hidden sm:flex" aria-label="Help">
                <CircleHelp size={18} />
              </button>
              <button type="button" className="icon-button relative" aria-label="Notifications">
                <Bell size={18} />
                <span className="notification-dot" />
              </button>
              <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
              <ThemeToggle />
              <Link href="/settings" className="avatar ml-1 hidden sm:inline-flex" aria-label="Account settings">
                {userInitials}
              </Link>
            </div>
          </header>
          {mobileNav && (
            <div className="fixed inset-x-0 top-[68px] z-30 border-b border-border bg-background px-4 py-4 shadow-lg lg:hidden">
              {nav}
            </div>
          )}
          <main className="mx-auto max-w-[1320px] px-4 py-7 pb-24 sm:px-8 sm:py-9 lg:pb-10">{children}</main>
          <div className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-border bg-background/95 px-1 py-2 backdrop-blur lg:hidden">
            {navItems.map(({ name, icon: Icon, href }) => {
              const highlighted = isRouteActive(pathname, href)
              return (
                <Link
                  key={name}
                  href={href}
                  className={`mobile-nav-item ${highlighted ? 'text-primary' : 'text-muted-foreground'}`}
                  aria-current={highlighted ? 'page' : undefined}
                >
                  <Icon size={19} />
                  <span>{name}</span>
                </Link>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
