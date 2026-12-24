import { Check } from 'lucide-react'
import { Fragment } from 'react'
import { cn } from '@/lib/utils'

const STEP_LABELS = ['Média', 'Ligne et réglages', 'Comptage'] as const

/** Étapes 1-2-3 de l'en-tête, communes aux 3 écrans du parcours d'analyse vidéo. */
export function AnalyseSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Étapes" className="m-0 flex list-none items-center gap-3 p-0">
      {STEP_LABELS.map((label, index) => {
        const step = (index + 1) as 1 | 2 | 3
        const done = step < current
        const active = step === current
        return (
          <Fragment key={label}>
            {index > 0 && (
              <li aria-hidden="true" className={cn('h-0.5 w-8 rounded-xs', done || active ? 'bg-ok' : 'bg-ln')} />
            )}
            <li
              aria-current={active ? 'step' : undefined}
              className={cn('flex items-center gap-2 text-[13px] font-semibold', active ? 'text-ink' : 'text-mut')}
            >
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-full font-mono text-[13px] font-semibold',
                  done && 'bg-ok text-white',
                  active && 'bg-lane text-onlane shadow-[0_0_0_4px_var(--lanes)]',
                  !done && !active && 'border border-ls text-mut',
                )}
              >
                {done ? <Check aria-hidden="true" size={14} strokeWidth={3} /> : step}
              </span>
              {label}
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
