import { describe, expect, it } from 'vitest'
import { jobPollInterval } from '@/api/jobs'

describe('jobPollInterval', () => {
  it('interroge toutes les 2 s pendant pending et running', () => {
    expect(jobPollInterval('pending')).toBe(2000)
    expect(jobPollInterval('running')).toBe(2000)
  })

  it('arrête le suivi une fois done ou failed', () => {
    expect(jobPollInterval('done')).toBe(false)
    expect(jobPollInterval('failed')).toBe(false)
  })

  it('arrête le suivi tant qu’aucun statut n’est connu', () => {
    expect(jobPollInterval(undefined)).toBe(false)
  })
})
