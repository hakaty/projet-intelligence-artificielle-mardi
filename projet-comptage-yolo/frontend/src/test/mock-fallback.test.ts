import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import { withMockFallback } from '@/api/mock/with-fallback'

describe('withMockFallback — VITE_USE_MOCKS=true (dev, tests, CI)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("renvoie la donnée simulée sans jamais appeler l'API réelle", async () => {
    const real = vi.fn(async (): Promise<string> => 'real')
    const result = await withMockFallback(real, () => 'mock')
    expect(result).toBe('mock')
    expect(real).not.toHaveBeenCalled()
  })
})

describe('withMockFallback — hors VITE_USE_MOCKS=true (production, ou dev contre une vraie API)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renvoie le résultat réel quand la route répond', async () => {
    const result = await withMockFallback(
      async (): Promise<string> => 'real',
      () => 'mock',
    )
    expect(result).toBe('real')
  })

  // F09a : avant, une 503/erreur réseau retombait quand même silencieusement sur le mock,
  // même sans VITE_USE_MOCKS=true — ce qui masquait une vraie panne en production derrière
  // des chiffres inventés. Ce n'est plus le cas : l'appelant doit afficher l'erreur réelle.
  it('ne retombe plus sur le mock quand la route répond 503 : propage l’erreur', async () => {
    await expect(
      withMockFallback(
        async (): Promise<string> => {
          throw new ApiError('Service indisponible : module non livré', 503)
        },
        () => 'mock',
      ),
    ).rejects.toThrow('Service indisponible : module non livré')
  })

  it('ne retombe plus sur le mock quand le réseau est injoignable : propage l’erreur', async () => {
    await expect(
      withMockFallback(
        async (): Promise<string> => {
          throw new ApiError('Service indisponible : connexion impossible')
        },
        () => 'mock',
      ),
    ).rejects.toThrow('Service indisponible : connexion impossible')
  })

  it('propage les autres erreurs (401, 422…) sans retomber sur le mock', async () => {
    await expect(
      withMockFallback(
        async (): Promise<string> => {
          throw new ApiError('Identifiants invalides', 401)
        },
        () => 'mock',
      ),
    ).rejects.toThrow('Identifiants invalides')
  })
})
