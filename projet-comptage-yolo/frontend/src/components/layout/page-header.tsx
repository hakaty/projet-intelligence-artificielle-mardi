import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'

export function PageHeader({
  breadcrumb,
  title,
  actions,
}: {
  breadcrumb: string
  title: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="sticky top-0 z-10 -mx-10 -mt-8 flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-ln bg-s1 px-10 py-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] leading-5 text-mut">{breadcrumb}</span>
        <h1 className="m-0 text-2xl leading-8 font-semibold tracking-tight text-ink">
          {title}
        </h1>
      </div>
      <div className="flex items-center gap-3">
        {actions}
        <ThemeToggle />
      </div>
    </header>
  )
}
