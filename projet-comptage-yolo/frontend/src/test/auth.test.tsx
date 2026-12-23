import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
