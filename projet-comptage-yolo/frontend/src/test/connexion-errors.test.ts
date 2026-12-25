import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { loginErrorMessage } from '@/pages/connexion'

describe('loginErrorMessage', () => {
  it('401 : message générique (ne confirme ni email ni mot de passe)', () => {
    expect(loginErrorMessage(new ApiError('Identifiants invalides', 401))).toMatch(/incorrect/)
  })

  it('429 : relaie le message de limite de débit du serveur', () => {
    expect(loginErrorMessage(new ApiError('Trop de requêtes, réessayez dans un instant', 429))).toBe(
      'Trop de requêtes, réessayez dans un instant',
    )
  })

  it('503 avec message serveur : relaie le message tel quel', () => {
    expect(loginErrorMessage(new ApiError('Serveur injoignable. Réessayez dans un instant.', 503))).toMatch(
      /injoignable/,
    )
  })

  it('erreur réseau sans message : message « serveur injoignable » par défaut', () => {
    expect(loginErrorMessage(new ApiError(''))).toMatch(/injoignable/)
  })

  it('erreur non-ApiError : message « serveur injoignable » par défaut', () => {
    expect(loginErrorMessage(new Error('boom'))).toMatch(/injoignable/)
  })
})
