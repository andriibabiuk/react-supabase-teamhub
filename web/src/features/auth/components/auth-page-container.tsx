import type { ReactNode } from 'react'

export function AuthPageContainer({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-sm pt-8">{children}</div>
}
