import { describe, expect, it } from 'vitest'
import { computeTodayStats } from '@/lib/supervision'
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
