'use client'

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted-foreground">{error.message || 'Unable to load your workspace.'}</p>
      <button className="button-primary" onClick={reset} type="button">
        Try again
      </button>
    </div>
  )
}
