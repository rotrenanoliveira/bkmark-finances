import { Wallet } from 'lucide-react'
import type { Metadata } from 'next'
import { LoginForm } from '@/app/(auth)/login/login-form'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to bkmark:finances with an access code sent to your e-mail.',
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="brand-mark mb-4">
            <Wallet size={19} />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">
            finances<span className="text-primary">.</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with an access code sent to your e-mail.</p>
        </div>
        <div className="panel">
          <LoginForm />
        </div>
      </div>
    </div>
  )
}
