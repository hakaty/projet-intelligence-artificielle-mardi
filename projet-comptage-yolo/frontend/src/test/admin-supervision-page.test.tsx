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

  it('affiche les cartes de services (API FastAPI, Modèle, LLM, 511NY, Purge) avec un badge d’état', async () => {
    await loginAndGoToSupervision()

    expect(screen.getAllByText('Modèle').length).toBeGreaterThan(0)
    expect(screen.getByText('Service LLM')).toBeInTheDocument()
    expect(screen.getByText('API 511NY')).toBeInTheDocument()
    expect(screen.getByText('Purge 24 h')).toBeInTheDocument()
    expect(screen.getAllByText('En ligne').length).toBeGreaterThanOrEqual(3)
    // API 511NY est volontairement en quota dégradé dans le mock : pas « tous en ligne ».
    expect(screen.getByText('Certains services ne répondent pas')).toBeInTheDocument()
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

  it('affiche le graphique « Jobs par heure » (mock faute de dates)', async () => {
    await loginAndGoToSupervision()

    expect(screen.getByRole('heading', { name: 'Jobs par heure' })).toBeInTheDocument()
    expect(screen.getByText(/Total :/)).toBeInTheDocument()
  })

  it('affiche le registre MLflow avec les valeurs du rapport (mock)', async () => {
    await loginAndGoToSupervision()

    expect(screen.getByRole('heading', { name: 'Modèles · registre MLflow' })).toBeInTheDocument()
    expect(screen.getByText('YOLO26n')).toBeInTheDocument()
    expect(screen.getByText('0.644')).toBeInTheDocument()
    expect(screen.getByText('Production')).toBeInTheDocument()
  })

  it('journaux d’erreurs : filtre Erreurs ne garde que les entrées ERROR', async () => {
    const user = await loginAndGoToSupervision()

    expect(screen.getByRole('heading', { name: "Journaux d'erreurs" })).toBeInTheDocument()
    expect(screen.getAllByText('ERROR').length).toBeGreaterThan(0)
    expect(screen.getAllByText('WARN').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('tab', { name: 'Erreurs' }))

    expect(screen.queryAllByText('WARN')).toHaveLength(0)
    expect(screen.getAllByText('ERROR').length).toBeGreaterThan(0)
  })
})
