import type { Metadata } from 'next'
import { PageHeading } from '@/components/finance/page-heading'
import { ProfileForm } from '@/components/finance/profile-form'
import { ThemeSwitchRow } from '@/components/theme-toggle'
import { logoutAction, signOutAllDevicesAction } from '@/lib/actions/auth'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Manage your profile, appearance preferences, and active sessions.',
}

export default async function SettingsPage() {
  const user = await requireUser()

  return (
    <>
      <PageHeading title="Settings" subtitle="Manage your profile and how bkmark:finances looks." />
      <div className="grid max-w-3xl gap-5">
        <ProfileForm user={user} />

        <section className="panel">
          <div className="mb-4">
            <h2 className="panel-title">Appearance</h2>
            <p className="panel-subtitle">Choose the look that feels right to you.</p>
          </div>
          <ThemeSwitchRow />
        </section>

        <section className="panel">
          <div className="mb-4">
            <h2 className="panel-title">Sessions</h2>
            <p className="panel-subtitle">Manage where you are signed in.</p>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 rounded-xl bg-muted/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">Sign out of all devices</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Revokes every active session, including this one. You will need a new access code to sign in again.
                </p>
              </div>
              <form action={signOutAllDevicesAction}>
                <button className="button-secondary shrink-0" type="submit">
                  Sign out of all devices
                </button>
              </form>
            </div>
            <form action={logoutAction}>
              <button className="button-secondary" type="submit">
                Sign out
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  )
}
