import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSimulatedJob, registerSimulatedJob } from '@/api/mock/jobs-sim'

describe('jobs-sim', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('simule pending puis running puis done pour un fichier normal', () => {
    registerSimulatedJob('job-ok', 'carrefour_maarif.mp4')

    expect(getSimulatedJob('job-ok')?.status).toBe('pending')

    vi.advanceTimersByTime(2000)
    expect(getSimulatedJob('job-ok')?.status).toBe('running')

    vi.advanceTimersByTime(5000)
    const done = getSimulatedJob('job-ok')
    expect(done?.status).toBe('done')
    expect(done?.result?.total).toBeGreaterThan(0)
  })

  it('termine en échec un fichier dont le nom contient « echec »', () => {
    registerSimulatedJob('job-ko', 'route_echec.mp4')

    vi.advanceTimersByTime(6000)
    const failed = getSimulatedJob('job-ko')
    expect(failed?.status).toBe('failed')
    expect(failed?.error).toBeTruthy()
  })

  it('renvoie undefined pour un job jamais enregistré', () => {
    expect(getSimulatedJob('inconnu')).toBeUndefined()
  })
})
