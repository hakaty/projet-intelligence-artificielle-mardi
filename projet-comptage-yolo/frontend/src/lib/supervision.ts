import { MOCK_JOBS_PER_HOUR } from '@/api/mock'
import type { JobOutWithExtras } from '@/api/types'

export interface TodayStats {
  jobsToday: number | null
  failuresToday: number | null
  avgDurationS: number | null
}

function isToday(iso: string): boolean {
  const date = new Date(iso)
  const now = new Date()
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

/** « — » (null) si aucun job ne porte `created_at` (champ optionnel, voir F05). */
export function computeTodayStats(jobs: JobOutWithExtras[]): TodayStats {
  const withDate = jobs.filter((job): job is JobOutWithExtras & { created_at: string } => !!job.created_at)
  if (withDate.length === 0) return { jobsToday: null, failuresToday: null, avgDurationS: null }

  const todays = withDate.filter((job) => isToday(job.created_at))
  const durations = todays
    .map((job) => job.result?.processing_s)
    .filter((value): value is number => typeof value === 'number')

  return {
    jobsToday: todays.length,
    failuresToday: todays.filter((job) => job.status === 'failed').length,
    avgDurationS: durations.length > 0 ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null,
  }
}

export interface HourBucket {
  hour: string
  ok: number
  ko: number
}

/**
 * Jobs terminés/échoués par heure : calculé depuis l'historique quand `created_at` est
 * connu, sinon le mock de la maquette (`MOCK_JOBS_PER_HOUR`) — jamais mélangé avec de
 * vraies données partielles.
 */
export function computeJobsPerHour(jobs: JobOutWithExtras[]): HourBucket[] {
  const withDate = jobs.filter((job): job is JobOutWithExtras & { created_at: string } => !!job.created_at)
  if (withDate.length === 0) return MOCK_JOBS_PER_HOUR

  const buckets = new Map<number, { ok: number; ko: number }>()
  for (const job of withDate) {
    if (job.status !== 'done' && job.status !== 'failed') continue
    const hour = new Date(job.created_at).getHours()
    const entry = buckets.get(hour) ?? { ok: 0, ko: 0 }
    if (job.status === 'done') entry.ok += 1
    else entry.ko += 1
    buckets.set(hour, entry)
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([hour, counts]) => ({ hour: `${String(hour).padStart(2, '0')}h`, ...counts }))
}
