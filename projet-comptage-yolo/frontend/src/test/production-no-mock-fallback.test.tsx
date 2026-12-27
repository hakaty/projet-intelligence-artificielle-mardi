import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { CamerasPage } from '@/pages/cameras'
import { useMockActive, resetMockStatus } from '@/lib/mock-status'
import { ThemeProvider } from '@/lib/theme'

function renderCameras() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/cameras']}>
          <Routes>
            <Route path="/cameras" element={<CamerasPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

/** Sonde l'état global du bandeau « Données simulées » sans l'afficher à l'écran. */
function MockStatusProbe({ onChange }: { onChange: (active: boolean) => void }) {
  onChange(useMockActive())
  return null
}

describe('production (VITE_USE_MOCKS≠"true") : plus de secours caché vers le mock sur 503', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
    resetMockStatus()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    resetMockStatus()
  })

  it('un 503 sur /v1/cameras affiche l’erreur réelle, pas la liste simulée ni le bandeau « Données simulées »', async () => {
    vi.spyOn(api, 'get').mockRejectedValue({
      isAxiosError: true,
      response: { status: 503, data: { detail: 'module caméras non livré' } },
      message: 'Request failed with status code 503',
    })

    let mockActive = false
    render(<MockStatusProbe onChange={(value) => (mockActive = value)} />)
    renderCameras()

    expect(await screen.findByText('Service de caméras 511NY indisponible')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Le service de caméras 511NY est momentanément indisponible. Vous pouvez analyser une vidéo ou une image.',
      ),
    ).toBeInTheDocument()
    // Les caméras simulées (I-495, NY-25A) ne doivent jamais apparaître hors mode mock.
    expect(screen.queryByText(/I-495/)).not.toBeInTheDocument()
    expect(mockActive).toBe(false)
  })

  it('une erreur qui n’est pas un 503 (ex. 500) sur /v1/cameras affiche le message générique avec « Réessayer »', async () => {
    vi.spyOn(api, 'get').mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { detail: 'erreur interne' } },
      message: 'Request failed with status code 500',
    })

    renderCameras()

    expect(await screen.findByText('Caméras indisponibles')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })
})
