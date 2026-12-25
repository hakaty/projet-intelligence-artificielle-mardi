import type { ReactNode } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import { withMidDots } from '@/lib/text'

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
    <header className="sticky top-14 z-10 -mx-4 -mt-4 flex min-h-20 flex-wrap items-center justify-between gap-4 border-b border-ln bg-s1 px-4 py-4 md:top-0 md:-mx-10 md:-mt-8 md:px-10">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span data-testid="breadcrumb" className="text-[13px] leading-5 text-mut">
          {withMidDots(breadcrumb)}
        </span>
        <h1 className="m-0 text-2xl leading-8 font-semibold tracking-tight text-ink">
          {title}
        </h1>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {actions}
        <span className="hidden md:block">
          <ThemeToggle />
        </span>
      </div>
    </header>
  )
}
