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
