import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api } from './client'
import { MOCK_HISTORY_COMPLET, MOCK_JOBS } from './mock'
import { getSimulatedJob } from './mock/jobs-sim'
import { withMockFallback } from './mock/with-fallback'
import type { JobListOut, JobOut, JobStatus } from './types'

const POLL_INTERVAL_MS = 2000

/** Toutes les 2 s pendant pending/running, arrêté dès que le job est done ou failed. */
export function jobPollInterval(status: JobStatus | undefined): number | false {
  return status === 'pending' || status === 'running' ? POLL_INTERVAL_MS : false
}

/** GET /v1/history (alias de /v1/jobs) : historique des jobs du compte. */
export async function fetchHistory(): Promise<JobListOut> {
  return withMockFallback(
    async () => (await api.get<JobListOut>('/v1/history')).data,
    () => ({ jobs: MOCK_JOBS }),
  )
}

/** GET /v1/jobs/{job_id} : état d'un job (pending, running, done, failed). */
export async function fetchJob(jobId: string): Promise<JobOut> {
  return withMockFallback(
    async () => (await api.get<JobOut>(`/v1/jobs/${jobId}`)).data,
    () => {
      const simulated = getSimulatedJob(jobId)
      if (simulated) return simulated
      const job =
        MOCK_JOBS.find((candidate) => candidate.job_id === jobId) ??
        MOCK_HISTORY_COMPLET.find((candidate) => candidate.job_id === jobId)
      if (!job) throw new Error('Job introuvable')
      return job
    },
  )
}

export function useHistory() {
  return useQuery({ queryKey: ['history'], queryFn: fetchHistory })
}

export function useJob(jobId: string | undefined, pollWhileActive = false) {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: () => fetchJob(jobId as string),
    enabled: !!jobId,
    refetchInterval: (query) => (pollWhileActive ? jobPollInterval(query.state.data?.status) : false),
  })
}

/**
 * « Inverser les sens » (F04) ne change rien à l'API : seul l'ordre des points envoyés
 * change. Le front doit donc garder ce choix lui-même pour afficher le bon libellé
 * Sens 1/Sens 2 sur l'écran Résultats ; gardé dans le cache TanStack Query, par job_id.
 */
function reversedQueryKey(jobId: string) {
  return ['job-line-reversed', jobId] as const
}

export function setJobLineReversed(queryClient: QueryClient, jobId: string, reversed: boolean): void {
  queryClient.setQueryData(reversedQueryKey(jobId), reversed)
}

export function useJobLineReversed(jobId: string | undefined): boolean {
  const queryClient = useQueryClient()
  if (!jobId) return false
  return queryClient.getQueryData<boolean>(reversedQueryKey(jobId)) ?? false
}
