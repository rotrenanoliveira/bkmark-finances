'use client'

import { ThemeProvider } from 'next-themes'
import { NuqsAdapter } from 'nuqs/adapters/next/app'

// Keep the FOUC-prevention script executable during SSR, while marking it as a
// data block on the client so React 19 does not log a console error when
// next-themes renders its inline <script> tag on client mounts/remounts.
const THEME_SCRIPT_PROPS = typeof window === 'undefined' ? undefined : { type: 'application/json' }

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange scriptProps={THEME_SCRIPT_PROPS}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </ThemeProvider>
  )
}
