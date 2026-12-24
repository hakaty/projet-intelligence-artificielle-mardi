import type { JobOutWithExtras } from '@/api/types'

export type HistoryTypeFilter = 'all' | 'video' | 'image' | 'camera'
export type SortDirection = 'asc' | 'desc'

export const PAGE_SIZE = 10

export function displayName(job: JobOutWithExtras): string {
  return job.original_filename ?? job.job_id.slice(0, 8)
}

/** Recherche sur le nom d'origine (s'il est connu) ou l'identifiant du job. */
export function matchesQuery(job: JobOutWithExtras, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return displayName(job).toLowerCase().includes(q) || job.job_id.toLowerCase().includes(q)
}

/** Un job sans `kind` connu (jeu « actuel ») ne correspond qu'au filtre "Tout". */
export function matchesType(job: JobOutWithExtras, type: HistoryTypeFilter): boolean {
  if (type === 'all') return true
  return job.kind === type
}

export function filterHistory(
  jobs: JobOutWithExtras[],
  filters: { query: string; type: HistoryTypeFilter },
): JobOutWithExtras[] {
  return jobs.filter((job) => matchesQuery(job, filters.query) && matchesType(job, filters.type))
}

export function countByType(jobs: JobOutWithExtras[]): Record<HistoryTypeFilter, number> {
  return {
    all: jobs.length,
    video: jobs.filter((job) => job.kind === 'video').length,
    image: jobs.filter((job) => job.kind === 'image').length,
    camera: jobs.filter((job) => job.kind === 'camera').length,
  }
}

/** Dates manquantes toujours en fin de liste, quel que soit le sens du tri. */
export function sortByDate(jobs: JobOutWithExtras[], direction: SortDirection): JobOutWithExtras[] {
  const withDate = jobs.filter((job) => job.created_at)
  const withoutDate = jobs.filter((job) => !job.created_at)
  withDate.sort((a, b) => {
    const diff = new Date(a.created_at as string).getTime() - new Date(b.created_at as string).getTime()
    return direction === 'asc' ? diff : -diff
  })
  return [...withDate, ...withoutDate]
}

export function paginate<T>(items: T[], page: number, pageSize = PAGE_SIZE): T[] {
  const start = (page - 1) * pageSize
  return items.slice(start, start + pageSize)
}

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

export interface HistorySummary {
  analysesTotal: number
  analysesDone: number
  vehiclesTotal: number
  cameraExtracts: number | null
  avgDurationS: number | null
}

/** Tuiles de synthèse calculées côté front : une donnée non calculable vaut `null` (→ « — »). */
export function computeSummary(jobs: JobOutWithExtras[]): HistorySummary {
  const analysesDone = jobs.filter((job) => job.status === 'done').length
  const vehiclesTotal = jobs.reduce((sum, job) => sum + (job.result?.total ?? 0), 0)

  const withKind = jobs.filter((job) => job.kind !== undefined)
  const cameraExtracts = withKind.length > 0 ? jobs.filter((job) => job.kind === 'camera').length : null

  const durations = jobs
    .map((job) => job.result?.processing_s ?? job.result?.duration_s)
    .filter((value): value is number => typeof value === 'number')
  const avgDurationS = durations.length > 0 ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null

  return { analysesTotal: jobs.length, analysesDone, vehiclesTotal, cameraExtracts, avgDurationS }
}
