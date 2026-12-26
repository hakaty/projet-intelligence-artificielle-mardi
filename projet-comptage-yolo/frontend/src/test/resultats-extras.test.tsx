import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ResultatsPage } from '@/pages/resultats'
import { ThemeProvider } from '@/lib/theme'

function renderResultats(jobId: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/resultats/${jobId}`]}>
          <Routes>
            <Route path="/resultats/:jobId" element={<ResultatsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('ResultatsPage — avec et sans champs optionnels', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('jeu « complet » : affiche le graphique des passages et la vitesse estimée', async () => {
    renderResultats('mock-job-complet-demo')

    expect(await screen.findByText('carrefour_maarif.mp4')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Passages par tranche de 10 s' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Vitesse estimée' })).toBeInTheDocument()
    // Le filtre Sens 1/Sens 2 n'apparaît que si by_class_direction est fourni.
    expect(screen.getByRole('radiogroup', { name: 'Sens affiché' })).toBeInTheDocument()
  })

  it("jeu « actuel » (CountOut seul) : masque passages, vitesse et le filtre de sens, n'invente rien", async () => {
    renderResultats('mock-job-carrefour-maarif')

    expect(await screen.findByText('carrefour_maarif.mp4')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Répartition par classe' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Passages par tranche de 10 s' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Vitesse estimée' })).not.toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Sens affiché' })).not.toBeInTheDocument()
    expect(screen.getByText('Les deux sens')).toBeInTheDocument()
  })
})
