import { MOCK_JOB_META } from '@/api/mock'
import { getJobMeta } from '@/lib/job-meta'

export interface JobDisplayMeta {
  fileName: string
  confidence: number | null
  createdAt: string | null
}

/** Nom lisible à partir du job_id quand ni la session ni le mock ne connaissent le fichier. */
function guessFileName(jobId: string): string {
  const slug = jobId.replace(/^mock-job-/, '').replace(/-/g, '_')
  return `${slug || jobId.slice(0, 8)}.mp4`
}

/**
 * Regroupe ce que le front sait vraiment d'un job (jamais renvoyé par `JobOut`, voir
 * `docs/integration-front.md`) : réglages gardés en mémoire pour un job lancé cette
 * session, sinon métadonnées de démonstration des mocks, sinon un nom de repli clair
 * plutôt qu'une valeur inventée.
 */
export function resolveJobDisplayMeta(jobId: string): JobDisplayMeta {
  const live = getJobMeta(jobId)
  if (live) return { fileName: live.fileName, confidence: live.confidence, createdAt: live.createdAt }

  const mock = MOCK_JOB_META[jobId]
  if (mock) return { fileName: mock.fileName, confidence: mock.confidence, createdAt: mock.createdAt }

  return { fileName: guessFileName(jobId), confidence: null, createdAt: null }
}
