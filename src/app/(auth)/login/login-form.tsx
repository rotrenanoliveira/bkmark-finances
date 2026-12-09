'use client'

import { useActionState, useEffect, useState } from 'react'
import { requestAccessCode, verifyAccessCode } from '@/lib/actions/auth'
import type { ActionResult } from '@/lib/validation/common'

type RequestState = ActionResult<{ message: string }> | null
type VerifyState = ActionResult | null

async function requestAction(_prev: RequestState, formData: FormData): Promise<RequestState> {
  return requestAccessCode(formData)
}

async function verifyAction(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  return verifyAccessCode(formData)
}

export function LoginForm() {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [requestState, requestFormAction, requestPending] = useActionState(requestAction, null)
  const [verifyState, verifyFormAction, verifyPending] = useActionState(verifyAction, null)

  useEffect(() => {
    if (requestState?.ok) {
      setStep('code')
    }
  }, [requestState])

  return (
    <div className="flex flex-col gap-4">
      {step === 'email' ? (
        <form action={requestFormAction} className="flex flex-col gap-4">
          <label className="form-field">
            <span>E-mail</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {requestState && !requestState.ok && (
            <p className="text-sm text-destructive" role="alert">
              {requestState.error}
            </p>
          )}
          <button className="button-primary" type="submit" disabled={requestPending}>
            {requestPending ? 'Sending…' : 'Send access code'}
          </button>
        </form>
      ) : (
        <form action={verifyFormAction} className="flex flex-col gap-4">
          <input type="hidden" name="email" value={email} />
          <p className="rounded-lg bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {requestState?.ok ? requestState.data.message : 'Enter the access code from your e-mail.'}
          </p>
          <label className="form-field">
            <span>Access code</span>
            <input
              name="code"
              autoComplete="one-time-code"
              required
              maxLength={12}
              placeholder="ABCD1234EFGH"
              className="font-mono uppercase tracking-widest"
            />
          </label>
          {verifyState && !verifyState.ok && (
            <p className="text-sm text-destructive" role="alert">
              {verifyState.error}
            </p>
          )}
          <button className="button-primary" type="submit" disabled={verifyPending}>
            {verifyPending ? 'Verifying…' : 'Sign in'}
          </button>
          <button type="button" className="button-secondary" onClick={() => setStep('email')}>
            Use a different e-mail
          </button>
        </form>
      )}
    </div>
  )
}
