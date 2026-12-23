import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '@/app/app-routes'
import { ThemeProvider } from '@/lib/theme'

function renderApp(initialPath: string) {
  const queryClient = new QueryClient()
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('AppShell', () => {
  it('affiche les 4 entrées de navigation', () => {
    renderApp('/analyse')
    const nav = screen.getByRole('navigation', { name: 'Navigation' })
    expect(nav).toHaveTextContent('Nouvelle analyse')
    expect(nav).toHaveTextContent('Caméras 511NY')
    expect(nav).toHaveTextContent('Historique')
    expect(nav).toHaveTextContent('Assistant')
  })

  it('affiche une page 404 pour une route inconnue', () => {
    renderApp('/cette-route-n-existe-pas')
    expect(screen.getByText('404 · Page introuvable')).toBeInTheDocument()
  })

  it("n'affiche pas la barre latérale sur /connexion", () => {
    renderApp('/connexion')
    expect(screen.queryByRole('navigation', { name: 'Navigation' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })
})
