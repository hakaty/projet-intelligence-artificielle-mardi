import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoriquePage } from '@/pages/historique'
import { ThemeProvider } from '@/lib/theme'

function renderHistorique(initialPath = '/historique') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/historique" element={<HistoriquePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('HistoriquePage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('jeu « actuel » (JobOut seul) : masque les tuiles sans donnée, affiche les analyses', async () => {
    renderHistorique('/historique')

    expect(await screen.findByRole('heading', { name: 'Historique' })).toBeInTheDocument()
    expect(await screen.findByText('Analyses')).toBeInTheDocument()
    // « Extraits 511NY » et « Temps moyen » n'ont pas de donnée dans le jeu actuel.
    const extraitsTile = screen.getByText('Extraits 511NY').closest('div')
    expect(within(extraitsTile as HTMLElement).getByText('—')).toBeInTheDocument()
  })

  it('jeu « complet » : affiche les tuiles chiffrées et les filtres par type', async () => {
    renderHistorique('/historique?mock=complet')

    expect(await screen.findByRole('tab', { name: /Vidéos/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Caméras/ })).toBeInTheDocument()
    const extraitsTile = screen.getByText('Extraits 511NY').closest('div')
    expect(within(extraitsTile as HTMLElement).queryByText('—')).not.toBeInTheDocument()
  })

  it('filtre "Vidéos" ne garde que les lignes vidéo', async () => {
    const user = userEvent.setup()
    renderHistorique('/historique?mock=complet')

    await screen.findByRole('tab', { name: /Vidéos/ })
    await user.click(screen.getByRole('tab', { name: /Vidéos/ }))

    expect(screen.getAllByText('Vidéo').length).toBeGreaterThan(0)
    expect(screen.queryByText('Caméra')).not.toBeInTheDocument()
  })

  it('sélecteur de mois désactivé quand aucun job ne connaît created_at (jeu actuel)', async () => {
    renderHistorique('/historique')

    expect(await screen.findByText('Toutes les dates')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mois précédent' })).toBeDisabled()
  })

  it('sélecteur de mois actif sur le jeu complet, navigue entre les mois', async () => {
    const user = userEvent.setup()
    renderHistorique('/historique?mock=complet')

    expect(await screen.findByText('Octobre 2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mois précédent' }))
    expect(await screen.findByText('Septembre 2026')).toBeInTheDocument()
    expect(screen.getByText('Aucun résultat pour ces filtres')).toBeInTheDocument()
  })

  it('aucun résultat pour une recherche impossible : propose d’effacer les filtres', async () => {
    const user = userEvent.setup()
    renderHistorique('/historique?mock=complet')

    const search = await screen.findByLabelText('Rechercher')
    await user.type(search, 'zzz-introuvable-zzz')

    expect(await screen.findByText('Aucun résultat pour ces filtres')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Effacer les filtres' })).toBeInTheDocument()
  })
})
