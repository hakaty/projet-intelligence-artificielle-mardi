import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import { withMockFallback } from '@/api/mock/with-fallback'

describe('withMockFallback', () => {
  // Les mocks forcés (VITE_USE_MOCKS=true en dev) ne doivent pas masquer le comportement
  // testé ici : seul le statut de l'erreur décide du secours sur le mock.
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('retombe sur la donnée simulée quand la route répond 503', async () => {
    const result = await withMockFallback(
      async () => {
        throw new ApiError('Module non livré', 503)
      },
      () => ({ mock: true }),
    )
    expect(result).toEqual({ mock: true })
  })

  it('retombe sur la donnée simulée quand le réseau est injoignable', async () => {
    const result = await withMockFallback(
      async () => {
        throw new ApiError('Network Error')
      },
      () => ({ mock: true }),
    )
    expect(result).toEqual({ mock: true })
  })

  it('propage les autres erreurs (401, 422…) sans retomber sur le mock', async () => {
    await expect(
      withMockFallback(
        async () => {
          throw new ApiError('Identifiants invalides', 401)
        },
        () => ({ mock: true }),
      ),
    ).rejects.toThrow('Identifiants invalides')
  })
})
