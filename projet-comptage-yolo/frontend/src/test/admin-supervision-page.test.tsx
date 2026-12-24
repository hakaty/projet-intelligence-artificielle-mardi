import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from './test-utils'

async function loginAndGoToSupervision() {
  renderApp('/admin/supervision')
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Adresse e-mail'), 'admin@demo.local')
  await user.type(screen.getByLabelText('Mot de passe'), 'demo-admin-2026')
  await user.click(screen.getByRole('button', { name: /se connecter/i }))
  expect(await screen.findByRole('heading', { name: 'Supervision' })).toBeInTheDocument()
  await screen.findByText('API FastAPI')
  return user
}

describe('AdminSupervisionPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('affiche les cartes de services avec un badge d’état', async () => {
    await loginAndGoToSupervision()

    expect(screen.getByText('Base SQLite')).toBeInTheDocument()
    expect(screen.getByText('MLflow')).toBeInTheDocument()
    expect(screen.getByText('Qdrant')).toBeInTheDocument()
    expect(screen.getByText('Modèle YOLO')).toBeInTheDocument()
    expect(screen.getByText('Assistant RAG')).toBeInTheDocument()
    expect(screen.getAllByText('En ligne').length).toBeGreaterThanOrEqual(5)
    expect(screen.getByText('Tous les services en ligne')).toBeInTheDocument()
  })

  it('purge les médias après confirmation', async () => {
    const user = await loginAndGoToSupervision()

    await user.click(screen.getByRole('button', { name: 'Purger maintenant' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Purger les médias maintenant ?')

    await user.click(screen.getByRole('button', { name: 'Purger' }))

    expect(await screen.findByText(/^\d+ médias? supprimés?\.$/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('le bouton Actualiser ne casse pas l’écran', async () => {
    const user = await loginAndGoToSupervision()

    await user.click(screen.getByRole('button', { name: 'Actualiser' }))
    expect(await screen.findByText('API FastAPI')).toBeInTheDocument()
  })

  it("affiche « — » pour les indicateurs non calculables (jeu « actuel » sans created_at)", async () => {
    await loginAndGoToSupervision()

    const tile = screen.getByText("Jobs aujourd'hui").closest('div')
    expect(within(tile as HTMLElement).getByText('—')).toBeInTheDocument()
  })
})
