import { describe, expect, it } from 'vitest'
import { computeJobsPerHour, computeTodayStats } from '@/lib/supervision'
import type { JobOutWithExtras } from '@/api/types'

function job(overrides: Partial<JobOutWithExtras>): JobOutWithExtras {
  return {
    job_id: 'job-1',
    status: 'done',
    progress: 1,
    result: null,
    error: null,
    ...overrides,
  }
}

describe('computeTodayStats', () => {
  it('renvoie des null si aucun job ne porte created_at', () => {
    const stats = computeTodayStats([job({})])
    expect(stats).toEqual({ jobsToday: null, failuresToday: null, avgDurationS: null })
  })

  it("compte les jobs et échecs d'aujourd'hui, ignore les autres jours", () => {
    const today = new Date().toISOString()
    const yesterday = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
    const stats = computeTodayStats([
      job({ created_at: today, status: 'done', result: { total: 1, by_class: {}, by_direction: { in: 1, out: 0 }, processing_s: 10 } }),
      job({ created_at: today, status: 'failed' }),
      job({ created_at: yesterday, status: 'done' }),
    ])
    expect(stats.jobsToday).toBe(2)
    expect(stats.failuresToday).toBe(1)
    expect(stats.avgDurationS).toBe(10)
  })
})

describe('computeJobsPerHour', () => {
  it('renvoie le mock de la maquette si aucun job ne porte created_at', () => {
    const buckets = computeJobsPerHour([job({})])
    expect(buckets.length).toBeGreaterThan(0)
    expect(buckets[0]).toHaveProperty('hour')
  })

  it('regroupe les jobs réels par heure (locale), terminés et échoués', () => {
    const hourA = new Date('2026-10-27T09:10:00Z').getHours()
    const hourB = new Date('2026-10-27T14:00:00Z').getHours()
    const labelA = `${String(hourA).padStart(2, '0')}h`
    const labelB = `${String(hourB).padStart(2, '0')}h`
    const buckets = computeJobsPerHour([
      job({ created_at: '2026-10-27T09:10:00Z', status: 'done' }),
      job({ created_at: '2026-10-27T09:40:00Z', status: 'done' }),
      job({ created_at: '2026-10-27T09:55:00Z', status: 'failed' }),
      job({ created_at: '2026-10-27T14:00:00Z', status: 'done' }),
    ])
    expect(buckets.find((b) => b.hour === labelA)).toEqual({ hour: labelA, ok: 2, ko: 1 })
    if (labelA !== labelB) {
      expect(buckets.find((b) => b.hour === labelB)).toEqual({ hour: labelB, ok: 1, ko: 0 })
    }
  })
})
