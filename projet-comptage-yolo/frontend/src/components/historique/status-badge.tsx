import type { JobOutWithExtras } from '@/api/types'

interface StatusVisual {
  label: string
  color: string
  bg: string
}

function visualFor(job: JobOutWithExtras): StatusVisual {
  if (job.status === 'done' && job.media_purged) {
    return { label: 'Vidéo purgée', color: 'var(--pend)', bg: 'color-mix(in srgb, var(--pend) 14%, transparent)' }
  }
  if (job.status === 'done') {
    return { label: 'Terminé', color: 'var(--ok)', bg: 'color-mix(in srgb, var(--ok) 14%, transparent)' }
  }
  if (job.status === 'failed') {
    return { label: 'Échec', color: 'var(--ko)', bg: 'color-mix(in srgb, var(--ko) 14%, transparent)' }
  }
  return { label: 'En cours', color: 'var(--run)', bg: 'color-mix(in srgb, var(--run) 14%, transparent)' }
}

export function StatusBadge({ job }: { job: JobOutWithExtras }) {
  const visual = visualFor(job)
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: visual.bg, color: visual.color }}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {visual.label}
    </span>
  )
}
