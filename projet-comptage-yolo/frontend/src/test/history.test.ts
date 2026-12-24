import { describe, expect, it } from 'vitest'
import {
  computeSummary,
  countByType,
  filterHistory,
  matchesType,
  pageCount,
  paginate,
  sortByDate,
} from '@/lib/history'
import type { JobOutWithExtras } from '@/api/types'

function job(partial: Partial<JobOutWithExtras> & { job_id: string }): JobOutWithExtras {
  return { status: 'done', progress: 1, result: null, error: null, ...partial }
}

describe('filterHistory / matchesType', () => {
  it('recherche sur le nom d’origine ou l’identifiant du job', () => {
    const jobs = [
      job({ job_id: 'abc12345', original_filename: 'carrefour_maarif.mp4' }),
      job({ job_id: 'def67890', original_filename: 'bd_zerktouni.mp4' }),
    ]
    expect(filterHistory(jobs, { query: 'maarif', type: 'all' })).toHaveLength(1)
    expect(filterHistory(jobs, { query: 'def6', type: 'all' })).toHaveLength(1)
    expect(filterHistory(jobs, { query: 'inconnu', type: 'all' })).toHaveLength(0)
  })

  it('un job sans kind connu ne correspond qu’au filtre "Tout"', () => {
    const noKind = job({ job_id: 'x' })
    expect(matchesType(noKind, 'all')).toBe(true)
    expect(matchesType(noKind, 'video')).toBe(false)
    expect(matchesType(noKind, 'image')).toBe(false)
    expect(matchesType(noKind, 'camera')).toBe(false)
  })

  it('filtre par type quand kind est fourni', () => {
    const jobs = [job({ job_id: 'a', kind: 'video' }), job({ job_id: 'b', kind: 'image' })]
    expect(filterHistory(jobs, { query: '', type: 'video' })).toHaveLength(1)
    expect(filterHistory(jobs, { query: '', type: 'image' })).toHaveLength(1)
    expect(filterHistory(jobs, { query: '', type: 'camera' })).toHaveLength(0)
  })
})

describe('countByType', () => {
  it('compte chaque type (jobs sans kind exclus des sous-totaux)', () => {
    const jobs = [
      job({ job_id: 'a', kind: 'video' }),
      job({ job_id: 'b', kind: 'video' }),
      job({ job_id: 'c', kind: 'image' }),
      job({ job_id: 'd' }),
    ]
    expect(countByType(jobs)).toEqual({ all: 4, video: 2, image: 1, camera: 0 })
  })
})

describe('sortByDate', () => {
  it('trie par date, les jobs sans date toujours en dernier', () => {
    const jobs = [
      job({ job_id: 'no-date' }),
      job({ job_id: 'old', created_at: '2026-10-01T00:00:00Z' }),
      job({ job_id: 'new', created_at: '2026-10-27T00:00:00Z' }),
    ]
    expect(sortByDate(jobs, 'desc').map((j) => j.job_id)).toEqual(['new', 'old', 'no-date'])
    expect(sortByDate(jobs, 'asc').map((j) => j.job_id)).toEqual(['old', 'new', 'no-date'])
  })
})

describe('paginate / pageCount', () => {
  it('découpe en pages de taille donnée', () => {
    const items = Array.from({ length: 23 }, (_, i) => i)
    expect(pageCount(items.length, 10)).toBe(3)
    expect(paginate(items, 1, 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(paginate(items, 3, 10)).toEqual([20, 21, 22])
  })
})

describe('computeSummary', () => {
  it('somme les véhicules et compte les analyses terminées', () => {
    const jobs = [
      job({ job_id: 'a', status: 'done', result: { total: 10, by_class: {}, by_direction: { in: 5, out: 5 } } }),
      job({ job_id: 'b', status: 'failed', result: null }),
      job({ job_id: 'c', status: 'done', result: { total: 5, by_class: {}, by_direction: { in: 2, out: 3 } } }),
    ]
    const summary = computeSummary(jobs)
    expect(summary.analysesTotal).toBe(3)
    expect(summary.analysesDone).toBe(2)
    expect(summary.vehiclesTotal).toBe(15)
  })

  it('masque (null) les extraits caméra et le temps moyen si aucun job ne connaît kind/durée', () => {
    const jobs = [job({ job_id: 'a', result: { total: 1, by_class: {}, by_direction: { in: 1, out: 0 } } })]
    const summary = computeSummary(jobs)
    expect(summary.cameraExtracts).toBeNull()
    expect(summary.avgDurationS).toBeNull()
  })

  it('calcule les extraits caméra et le temps moyen quand les extras sont fournis', () => {
    const jobs = [
      job({
        job_id: 'a',
        kind: 'camera',
        result: { total: 10, by_class: {}, by_direction: { in: 5, out: 5 }, processing_s: 20 },
      }),
      job({
        job_id: 'b',
        kind: 'video',
        result: { total: 5, by_class: {}, by_direction: { in: 2, out: 3 }, processing_s: 40 },
      }),
    ]
    const summary = computeSummary(jobs)
    expect(summary.cameraExtracts).toBe(1)
    expect(summary.avgDurationS).toBe(30)
  })
})
