import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { renderApp } from './test-utils'

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Adresse e-mail'), email)
  await user.type(screen.getByLabelText('Mot de passe'), password)
  await user.click(screen.getByRole('button', { name: /se connecter/i }))
}

describe('Connexion (mocks)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('connecte un admin et affiche la section Administration', async () => {
    renderApp('/connexion')
    await fillAndSubmit('admin@demo.local', 'demo-admin-2026')

    expect(await screen.findByRole('heading', { name: 'Nouvelle analyse' })).toBeInTheDocument()
    expect(screen.getByText('Comptes')).toBeInTheDocument()
  })

  it("connecte un utilisateur standard sans section Administration", async () => {
    renderApp('/connexion')
    await fillAndSubmit('user@demo.local', 'demo-user-2026')

    expect(await screen.findByRole('heading', { name: 'Nouvelle analyse' })).toBeInTheDocument()
    expect(screen.queryByText('Comptes')).not.toBeInTheDocument()
  })

  it('affiche un message sur identifiants invalides (401)', async () => {
    renderApp('/connexion')
    await fillAndSubmit('user@demo.local', 'mauvais-mot-de-passe')

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect')
  })

  it('redirige vers /interdit un utilisateur qui visite une route admin', async () => {
    renderApp('/admin/comptes')
    await fillAndSubmit('user@demo.local', 'demo-user-2026')

    expect(
      await screen.findByRole('heading', { name: 'Cette page est réservée aux administrateurs' }),
    ).toBeInTheDocument()
  })
})

describe("Connexion (hors VITE_USE_MOCKS=true, ex. production)", () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  // F09a : avant, une 503 sur /auth/token connectait quand même en douce avec un compte de
  // démo si les identifiants saisis correspondaient — un comportement qui n'a plus lieu
  // d'être hors mode mock (et qui exposerait des comptes de démo en production).
  it('un 503 sur /auth/token affiche l’erreur réelle, ne connecte pas avec un compte de démo', async () => {
    vi.spyOn(api, 'post').mockRejectedValue({
      isAxiosError: true,
      response: { status: 503, data: { detail: 'auth non livrée' } },
      message: 'Request failed with status code 503',
    })

    renderApp('/connexion')
    await fillAndSubmit('user@demo.local', 'demo-user-2026')

    // `vi.spyOn(api, 'post')` remplace l'appel réseau avant l'intercepteur axios (qui formate
    // « Service indisponible : … », testé isolément dans api-client.test.ts) : ici, on
    // vérifie seulement ce qui compte pour F09a — un échec réel, jamais une connexion de
    // démo silencieuse.
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Nouvelle analyse' })).not.toBeInTheDocument()
  })
})
