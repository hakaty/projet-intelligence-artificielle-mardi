import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { withMidDots } from '@/lib/text'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      {Icon && (
        <span className="flex size-12 items-center justify-center rounded-full bg-s2 text-mut">
          <Icon aria-hidden="true" size={22} />
        </span>
      )}
      <p className="text-[15px] font-semibold text-ink">{withMidDots(title)}</p>
      {description && <p className="max-w-sm text-[13px] text-mut">{description}</p>}
      {action}
    </div>
  )
}
