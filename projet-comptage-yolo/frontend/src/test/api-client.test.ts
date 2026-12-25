import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, isServiceUnavailable } from '@/api/client'
import { getToken, setToken } from '@/auth/token-store'

// `api.interceptors.response` ne reste pas un tableau typé dans les types axios publics,
// mais Axios l'expose bien à l'exécution (handlers[].rejected) : seul moyen d'appeler
// l'intercepteur directement, sans dépendre d'un vrai aller-retour réseau.
function rejectedHandler() {
  const handlers = (api.interceptors.response as unknown as { handlers: { rejected: (error: unknown) => unknown }[] })
    .handlers
  return handlers[handlers.length - 1].rejected
}

describe('intercepteur de réponse axios (session expirée, accès refusé, débit)', () => {
  beforeEach(() => {
    setToken('un-jeton')
  })

  afterEach(() => {
    setToken(null)
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('401 (hors /auth/token) : efface le jeton et redirige vers /connexion', async () => {
    // jsdom ne permet pas de spyOn(window.location, 'assign') (propriété non reconfigurable) :
    // on remplace tout l'objet global le temps du test.
    const assignSpy = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign: assignSpy })

    await expect(
      rejectedHandler()({ config: { url: '/v1/history' }, response: { status: 401 } }),
    ).rejects.toThrow()

    expect(getToken()).toBeNull()
    expect(assignSpy).toHaveBeenCalledWith('/connexion')
  })

  it('401 sur /auth/token (identifiants invalides au login) : ne déconnecte pas, ne redirige pas', async () => {
    // jsdom ne permet pas de spyOn(window.location, 'assign') (propriété non reconfigurable) :
    // on remplace tout l'objet global le temps du test.
    const assignSpy = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign: assignSpy })

    await expect(
      rejectedHandler()({ config: { url: '/auth/token' }, response: { status: 401 } }),
    ).rejects.toThrow()

    expect(getToken()).toBe('un-jeton')
    expect(assignSpy).not.toHaveBeenCalled()
  })

  it('403 : redirige vers /interdit sans effacer le jeton', async () => {
    // jsdom ne permet pas de spyOn(window.location, 'assign') (propriété non reconfigurable) :
    // on remplace tout l'objet global le temps du test.
    const assignSpy = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign: assignSpy })

    await expect(
      rejectedHandler()({ config: { url: '/v1/admin/users' }, response: { status: 403 } }),
    ).rejects.toThrow()

    expect(getToken()).toBe('un-jeton')
    expect(assignSpy).toHaveBeenCalledWith('/interdit')
  })

  it('429 : rejette une ApiError avec un message exploitable par l’UI', async () => {
    await expect(rejectedHandler()({ config: { url: '/v1/count/video' }, response: { status: 429 } })).rejects.toMatchObject(
      { status: 429, message: 'Trop de requêtes, réessayez dans un instant' },
    )
  })
})

describe('isServiceUnavailable', () => {
  it('503 ou erreur réseau (pas de réponse) : vrai', () => {
    expect(isServiceUnavailable(new ApiError('Module non livré', 503))).toBe(true)
    expect(isServiceUnavailable(new ApiError('Network Error'))).toBe(true)
  })

  it('autre statut (401, 422…) : faux', () => {
    expect(isServiceUnavailable(new ApiError('Identifiants invalides', 401))).toBe(false)
  })
})
