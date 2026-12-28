import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from '@/api/client'
import { CamerasPage } from '@/pages/cameras'
import { ThemeProvider } from '@/lib/theme'

const CAMERAS = [{ id: 'CT7-1', name: 'I-110 : (196) Avenue 26 Off Ramp', location: 'I-110 · South' }]

function renderCameras() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/cameras']}>
          <Routes>
            <Route path="/cameras" element={<CamerasPage />} />
            <Route path="/resultats/:jobId" element={<p>Résultat du job</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('CamerasPage — enregistrement (POST /v1/cameras/{id}/record)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'false')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('« Enregistrer » lance /record puis navigue vers /resultats/{job_id}', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: CAMERAS })
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { job_id: 'job-abc', status: 'pending', progress: 0, result: null, error: null } })

    renderCameras()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /I-110/ }))
    await user.click(screen.getByRole('button', { name: /Enregistrer \d+ s et compter/ }))

    expect(await screen.findByText('Résultat du job')).toBeInTheDocument()
    expect(post).toHaveBeenCalledWith('/v1/cameras/CT7-1/record', { duration_seconds: 20 })
  })

  it("affiche le detail d'erreur de l'API (503) plutôt que le message générique", async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: CAMERAS })
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError('Service indisponible : Le flux de cette caméra ne répond pas : en essayer une autre', 503),
    )

    renderCameras()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /I-110/ }))
    await user.click(screen.getByRole('button', { name: /Enregistrer \d+ s et compter/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Le flux de cette caméra ne répond pas')
  })

  it("sans detail (erreur réseau) : garde le message générique", async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: CAMERAS })
    vi.spyOn(api, 'post').mockRejectedValue(new Error('boom'))

    renderCameras()
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /I-110/ }))
    await user.click(screen.getByRole('button', { name: /Enregistrer \d+ s et compter/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent("L'enregistrement a échoué. Réessayez dans un instant.")
  })
})
