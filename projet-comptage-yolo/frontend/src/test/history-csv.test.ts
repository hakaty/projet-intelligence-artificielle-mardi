import { describe, expect, it } from 'vitest'
import { buildHistoryCsv } from '@/lib/history-csv'
import type { JobOutWithExtras } from '@/api/types'

describe('buildHistoryCsv', () => {
  it('une ligne par job, avec les colonnes par classe rencontrées', () => {
    const jobs: JobOutWithExtras[] = [
      {
        job_id: 'hist-a',
        status: 'done',
        progress: 1,
        error: null,
        created_at: '2026-10-27T14:05:00Z',
        original_filename: 'carrefour_maarif.mp4',
        kind: 'video',
        result: { total: 176, by_class: { car: 132, truck: 10 }, by_direction: { in: 91, out: 85 } },
      },
      {
        job_id: 'hist-b',
        status: 'failed',
        progress: 0.4,
        error: 'Vidéo illisible',
        kind: 'video',
        result: null,
      },
    ]
    const csv = buildHistoryCsv(jobs)
    const lines = csv.split('\n')
    expect(lines[0]).toBe('date,media,type,vehicules,statut,Voitures,Camions')
    expect(lines).toContain('2026-10-27T14:05:00Z,carrefour_maarif.mp4,Vidéo,176,Terminé,132,10')
    expect(lines).toContain(',hist-b,Vidéo,,Échec,,')
  })

  it('marque « Vidéo purgée » quand media_purged est vrai', () => {
    const jobs: JobOutWithExtras[] = [
      {
        job_id: 'hist-c',
        status: 'done',
        progress: 1,
        error: null,
        media_purged: true,
        result: { total: 58, by_class: {}, by_direction: { in: 30, out: 28 } },
      },
    ]
    expect(buildHistoryCsv(jobs)).toContain('Vidéo purgée')
  })
})
