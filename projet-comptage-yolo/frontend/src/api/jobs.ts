import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { MOCK_JOBS } from './mock'
import { withMockFallback } from './mock/with-fallback'
import type { JobListOut, JobOut } from './types'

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
      const job = MOCK_JOBS.find((candidate) => candidate.job_id === jobId)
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
    refetchInterval: (query) => {
      if (!pollWhileActive) return false
      const status = query.state.data?.status
      return status === 'pending' || status === 'running' ? 2000 : false
    },
  })
}
