import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/api/client'
import { AdminComptesPage } from '@/pages/admin-comptes'
import { AdminCorpusPage } from '@/pages/admin-corpus'
import { AdminSupervisionPage } from '@/pages/admin-supervision'
import { AssistantPage } from '@/pages/assistant'
import { ThemeProvider } from '@/lib/theme'
import type { ReactNode } from 'react'

vi.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 1, email: 'admin@x.ma', role: 'admin' } }) }))

function renderPage(page: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MemoryRouter>{page}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

// Formats exacts de rag/assistant/corpus_admin.py (list_documents, status, quality).
const DOC = { id: 'loi 52#05', name: 'Loi 52-05', source: 'SGG', passages: 300, added_at: '2026-12-01', status: 'indexed', error: null }
const QUALITY = { recall_at_5: 0.81, mrr: 0.72, faithfulness: 0.93, relevancy: 0.67, abstention_threshold: 0.42 }
const IDLE = { state: 'idle', processed: 0, total: 0, step: null, error: null, corpus_version: 'v7', last_indexed_at: null }
const RUNNING = { ...IDLE, state: 'running', processed: 50, total: 200, step: 'encoding' }

function mockCorpus(status: () => object, docs: () => object[] = () => [DOC]) {
  return vi.spyOn(api, 'get').mockImplementation(async (url) => ({
    data: url === '/v1/rag/status' ? { ...status(), quality: QUALITY } : docs(),
  }))
}

beforeEach(() => {
  vi.stubEnv('VITE_USE_MOCKS', 'false')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('AdminCorpusPage — format réel de /v1/rag/status', () => {
  it('affiche la qualité (relevancy), le seuil et la version du corpus', async () => {
    mockCorpus(() => IDLE)
    renderPage(<AdminCorpusPage />)
    expect(await screen.findByText('0.67')).toBeInTheDocument()
    expect(screen.getByText('v7')).toBeInTheDocument()
    expect(screen.getByText(/0,42/)).toBeInTheDocument()
  })

  it('suit la réindexation réelle puis relit les documents à la fin', async () => {
    let status: object = RUNNING
    let passages = 300
    mockCorpus(
      () => status,
      () => [{ ...DOC, passages }],
    )
    renderPage(<AdminCorpusPage />)
    expect(await screen.findByText('50 / 200 passages')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réindexation…' })).toBeDisabled()

    status = IDLE
    passages = 321
    expect(await screen.findByText('321 / 321 passages', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByText('Terminée')).toBeInTheDocument()
  })

  it('affiche l’erreur de la dernière réindexation', async () => {
    mockCorpus(() => ({ ...IDLE, error: 'Qdrant injoignable' }))
    renderPage(<AdminCorpusPage />)
    expect(await screen.findByText(/Qdrant injoignable/)).toBeInTheDocument()
    expect(screen.getByText('Échec')).toBeInTheDocument()
  })

  it('503 : « Corpus indisponible », pas un corpus vide', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new ApiError('Service indisponible : module non livré', 503))
    renderPage(<AdminCorpusPage />)
    expect(await screen.findByText('Corpus indisponible')).toBeInTheDocument()
    expect(screen.queryByText('Aucun document dans le corpus')).not.toBeInTheDocument()
  })

  it('suppression refusée (409) : message dans la fenêtre, identifiant encodé', async () => {
    mockCorpus(() => IDLE)
    const del = vi.spyOn(api, 'delete').mockRejectedValue(new ApiError('Réindexation en cours', 409))
    const user = userEvent.setup()
    renderPage(<AdminCorpusPage />)
    await user.click(await screen.findByRole('button', { name: 'Supprimer Loi 52-05' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveTextContent('Réindexation en cours'))
    expect(del).toHaveBeenCalledWith('/v1/rag/documents/loi%2052%2305')
  })
})

describe('AdminComptesPage — erreurs réelles', () => {
  it('une erreur 409 ne réapparaît pas à la réouverture de la fenêtre', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 1, email: 'admin@x.ma', role: 'admin', active: true }] })
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError('Cet email est déjà utilisé', 409))
    const user = userEvent.setup()
    renderPage(<AdminComptesPage />)

    await user.click(await screen.findByRole('button', { name: 'Créer un compte' }))
    await user.type(screen.getByLabelText('Adresse e-mail'), 'admin@x.ma')
    await user.click(screen.getByRole('button', { name: 'Générer un mot de passe' }))
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }))
    expect(await screen.findByText('Cet email est déjà utilisé')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    await user.click(screen.getByRole('button', { name: 'Créer un compte' }))
    expect(screen.queryByText('Cet email est déjà utilisé')).not.toBeInTheDocument()
  })

  it('échec du chargement : « Comptes indisponibles »', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new ApiError('erreur interne', 500))
    renderPage(<AdminComptesPage />)
    expect(await screen.findByText('Comptes indisponibles')).toBeInTheDocument()
  })
})

describe('aucune donnée de la maquette hors mocks', () => {
  it('Supervision : pas de faux journaux d’erreurs', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url) => ({
      data: url === '/health' ? { status: 'ok', version: '0.1.0' } : { jobs: [] },
    }))
    renderPage(<AdminSupervisionPage />)
    expect(await screen.findByText("Journaux pas encore fournis par l'API.")).toBeInTheDocument()
    expect(screen.queryByText(/vidéo corrompue/)).not.toBeInTheDocument()
  })

  it('Assistant : LLM absent (503) → indisponible, sans corpus inventé', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError('Service indisponible : Aucun LLM disponible', 503))
    const user = userEvent.setup()
    renderPage(<AssistantPage />)
    expect(screen.queryByText(/passages indexés/)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Votre question'), 'Priorité au rond-point ?')
    await user.click(screen.getByLabelText('Envoyer'))
    expect(await screen.findByText(/momentanément indisponible/)).toBeInTheDocument()
  })
})
