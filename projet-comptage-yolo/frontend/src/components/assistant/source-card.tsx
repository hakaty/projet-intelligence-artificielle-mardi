import type { SourceOutWithExtras } from '@/api/types'
import { Sep } from '@/components/ui/sep'

export function SourceCard({
  source,
  index,
  highlighted,
  onToggle,
}: {
  source: SourceOutWithExtras
  index: number
  highlighted: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={highlighted}
      className="flex flex-col gap-1.5 rounded-control p-3 text-left"
      style={
        highlighted
          ? { border: '1px solid var(--lane)', boxShadow: '0 0 0 1px var(--lane)', background: 'var(--lanes)' }
          : { border: '1px solid var(--ln)', background: 'var(--s0)' }
      }
    >
      <span className="flex items-center gap-2">
        <span
          className="flex size-[22px] shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold"
          style={
            highlighted
              ? { background: 'var(--lane)', color: 'var(--onlane)' }
              : { background: 'var(--lanes)', color: 'var(--lanek)' }
          }
        >
          {index + 1}
        </span>
        <span className="text-[13px] font-semibold text-ink">
          {source.document}
          <Sep />
          {source.article}
        </span>
      </span>
      <span className="text-xs leading-[18px] text-mut italic">{'«'} {source.excerpt} {'»'}</span>
      {source.score !== null && source.score !== undefined && (
        <span className="flex justify-end font-mono text-[11px] text-mut">
          <span className="whitespace-nowrap">pertinence {source.score.toFixed(2).replace('.', ',')}</span>
        </span>
      )}
    </button>
  )
}
