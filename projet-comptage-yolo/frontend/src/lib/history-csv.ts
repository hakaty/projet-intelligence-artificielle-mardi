import type { JobOutWithExtras } from '@/api/types'
import { classLabel } from '@/lib/classes'
import { displayName } from '@/lib/history'

function csvEscape(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csvRow(values: (string | number)[]): string {
  return values.map(csvEscape).join(',')
}

const TYPE_LABEL: Record<string, string> = { video: 'Vidéo', image: 'Image', camera: 'Caméra' }
const STATUS_LABEL: Record<string, string> = {
  done: 'Terminé',
  running: 'En cours',
  pending: 'En cours',
  failed: 'Échec',
}

function statusLabel(job: JobOutWithExtras): string {
  if (job.status === 'done' && job.media_purged) return 'Vidéo purgée'
  return STATUS_LABEL[job.status] ?? job.status
}

/** CSV de la liste filtrée (pas seulement la page affichée) : date, média, type, véhicules, statut, par classe. */
export function buildHistoryCsv(jobs: JobOutWithExtras[]): string {
  const classKeys = Array.from(new Set(jobs.flatMap((job) => Object.keys(job.result?.by_class ?? {}))))
  const header = ['date', 'media', 'type', 'vehicules', 'statut', ...classKeys.map((key) => classLabel(key))]
  const lines = [csvRow(header)]

  for (const job of jobs) {
    const row = [
      job.created_at ?? '',
      displayName(job),
      job.kind ? (TYPE_LABEL[job.kind] ?? job.kind) : '',
      job.result?.total ?? '',
      statusLabel(job),
      ...classKeys.map((key) => job.result?.by_class[key] ?? ''),
    ]
    lines.push(csvRow(row))
  }

  return lines.join('\n')
}
