import type { CountOut, JobOut } from '@/api/types'

/**
 * Simule côté front la progression `pending → running → done/failed` d'un job vidéo,
 * le temps que le backend ne soit pas branché (503). Un fichier dont le nom contient
 * « echec » termine en échec, pour rejouer l'écran `Traitement_echec.png`.
 */
interface SimulatedJob {
  jobId: string
  fileName: string
  createdAt: number
}

const PENDING_MS = 1200
const RUNNING_MS = 4500

const jobs = new Map<string, SimulatedJob>()

export function registerSimulatedJob(jobId: string, fileName: string): void {
  jobs.set(jobId, { jobId, fileName, createdAt: Date.now() })
}

function demoResult(): CountOut {
  return {
    total: 143,
    by_class: { car: 108, motorcycle: 19, bus: 6, truck: 10 },
    by_direction: { in: 74, out: 69 },
  }
}

export function getSimulatedJob(jobId: string): JobOut | undefined {
  const job = jobs.get(jobId)
  if (!job) return undefined

  const elapsed = Date.now() - job.createdAt
  const isFailure = job.fileName.toLowerCase().includes('echec')

  if (elapsed < PENDING_MS) {
    return { job_id: jobId, status: 'pending', progress: 0, result: null, error: null }
  }

  if (elapsed < RUNNING_MS) {
    const progress = Math.min(0.95, (elapsed - PENDING_MS) / (RUNNING_MS - PENDING_MS))
    if (isFailure && progress >= 0.3) {
      return {
        job_id: jobId,
        status: 'failed',
        progress: 0.31,
        result: null,
        error: "L'image 729 de la vidéo est illisible (fichier probablement tronqué).",
      }
    }
    return { job_id: jobId, status: 'running', progress, result: null, error: null }
  }

  if (isFailure) {
    return {
      job_id: jobId,
      status: 'failed',
      progress: 0.31,
      result: null,
      error: "L'image 729 de la vidéo est illisible (fichier probablement tronqué).",
    }
  }

  return { job_id: jobId, status: 'done', progress: 1, result: demoResult(), error: null }
}
