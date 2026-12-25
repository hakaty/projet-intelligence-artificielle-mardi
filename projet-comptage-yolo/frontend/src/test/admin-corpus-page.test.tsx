import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from './test-utils'

async function loginAndGoToCorpus() {
  renderApp('/admin/corpus')
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Adresse e-mail'), 'admin@demo.local')
  await user.type(screen.getByLabelText('Mot de passe'), 'demo-admin-2026')
  await user.click(screen.getByRole('button', { name: /se connecter/i }))
  expect(await screen.findByRole('heading', { name: 'Corpus réglementaire' })).toBeInTheDocument()
  // Le squelette de chargement affiche aussi ce titre : on attend un document, qui
  // n'existe que dans l'état chargé, pour être sûr que la liste est affichée.
  await screen.findByText('Loi 52-05 portant Code de la route')
  return user
}

describe('AdminCorpusPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('affiche les documents avec leur état d’indexation', async () => {
    await loginAndGoToCorpus()

    expect(screen.getByText('Loi 52-05 portant Code de la route')).toBeInTheDocument()
    expect(screen.getAllByText('Indexé').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Erreur').length).toBeGreaterThan(0)
    expect(screen.getAllByText('À indexer').length).toBeGreaterThan(0)
  })

  it('ajoute un document : passe en « En cours »', async () => {
    const user = await loginAndGoToCorpus()

    const file = new File(['contenu'], 'arrete-local.txt', { type: 'text/plain' })
    const input = screen.getByLabelText('Ajouter un document')
    await user.upload(input, file)

    expect(await screen.findByText('arrete-local.txt')).toBeInTheDocument()
    expect(screen.getAllByText('En cours').length).toBeGreaterThan(0)
  })

  it('supprime un document après confirmation', async () => {
    const user = await loginAndGoToCorpus()

    await user.click(screen.getByRole('button', { name: /Supprimer Guide de sécurité routière/ }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Supprimer ce document ?')
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))

    await waitFor(() => expect(screen.queryByText('Guide de sécurité routière')).not.toBeInTheDocument())
  })

  it('relance l’indexation de tous les documents', async () => {
    const user = await loginAndGoToCorpus()

    await user.click(screen.getByRole('button', { name: "Relancer l'indexation" }))
    expect(await screen.findByText('Réindexation…')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Réindexation' })).toBeInTheDocument()
    expect(screen.getByText('Extraction PyMuPDF')).toBeInTheDocument()
    expect(screen.getByText('Index Qdrant')).toBeInTheDocument()
  })

  it('affiche la carte « Qualité mesurée » (valeurs mock)', async () => {
    await loginAndGoToCorpus()

    expect(screen.getByRole('heading', { name: 'Qualité mesurée' })).toBeInTheDocument()
    expect(screen.getByText('Recall@5')).toBeInTheDocument()
    expect(screen.getByText('0.86')).toBeInTheDocument()
  })
})
