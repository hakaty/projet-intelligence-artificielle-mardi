import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AssistantPage } from '@/pages/assistant'
import { ThemeProvider } from '@/lib/theme'

function renderAssistant(initialEntry: string | { pathname: string; state?: unknown } = '/assistant') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/assistant" element={<AssistantPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return within(screen.getByRole('region', { name: 'Conversation' }))
}

describe('AssistantPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('état vide : bloc centré, suggestions en cartes, champ de question', async () => {
    renderAssistant()

    expect(await screen.findByRole('heading', { name: 'Assistant' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Posez une question sur le Code de la route marocain' })).toBeInTheDocument()
    expect(screen.getByLabelText('Votre question')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Limites de vitesse en ville' })).toBeInTheDocument()
    // Remplace « Priorité au rond-point » (hors corpus avec cette formulation, voir rapport).
    expect(screen.getByRole('button', { name: 'Distance de sécurité entre véhicules' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Priorité au rond-point' })).not.toBeInTheDocument()
  })

  it('une question envoyée fait disparaître le bloc vide et les suggestions', async () => {
    const user = userEvent.setup()
    const conversation = renderAssistant()

    expect(screen.getByRole('heading', { name: 'Posez une question sur le Code de la route marocain' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Votre question'), 'Les camions peuvent-ils circuler en centre-ville ?')
    await user.click(screen.getByLabelText('Envoyer'))

    expect(screen.queryByRole('heading', { name: 'Posez une question sur le Code de la route marocain' })).not.toBeInTheDocument()
    expect(await conversation.findByText(/Art\. 64/, {}, { timeout: 8000 })).toBeInTheDocument()
  })

  it(
    'question sourcée : affiche la réponse avec pastilles [n] liées aux sources',
    async () => {
      const user = userEvent.setup()
      const conversation = renderAssistant()

      await user.type(screen.getByLabelText('Votre question'), 'Les camions peuvent-ils circuler en centre-ville ?')
      await user.click(screen.getByLabelText('Envoyer'))

      expect(await conversation.findByText(/Art\. 64/, {}, { timeout: 8000 })).toBeInTheDocument()
      expect(conversation.getByText(/Art\. 12/)).toBeInTheDocument()
      expect(conversation.getByText('2 sources citées')).toBeInTheDocument()

      const pill = conversation.getByRole('button', { name: 'Voir la source 1' })
      await user.click(pill)
      const firstSourceButton = conversation.getByText(/Art\. 64/).closest('button')
      expect(firstSourceButton).toHaveAttribute('aria-pressed', 'true')
    },
    10_000,
  )

  it(
    'abstention : aucune source, badge « Pas de source assez pertinente »',
    async () => {
      const user = userEvent.setup()
      const conversation = renderAssistant()

      await user.type(screen.getByLabelText('Votre question'), "Quelle est l'amende pour un camion sans autorisation ?")
      await user.click(screen.getByLabelText('Envoyer'))

      expect(await conversation.findByText('Pas de source assez pertinente', {}, { timeout: 8000 })).toBeInTheDocument()
      expect(conversation.queryByText(/sources? citée/)).not.toBeInTheDocument()
    },
    10_000,
  )

  it("carte « Lié à l'analyse » affichée depuis Résultats, puis retirée", async () => {
    const user = userEvent.setup()
    renderAssistant({
      pathname: '/assistant',
      state: {
        prefill: 'Que peux-tu me dire sur les 176 véhicules comptés dans carrefour_maarif.mp4 ?',
        context: { fileName: 'carrefour_maarif.mp4', summary: '176 véhicules comptés, dont 97 dans le sens 1' },
      },
    })

    const removeButton = await screen.findByRole('button', { name: 'Retirer' })
    const card = removeButton.closest('div')
    expect(card).not.toBeNull()
    expect(within(card as HTMLElement).getByText('carrefour_maarif.mp4')).toBeInTheDocument()
    expect(within(card as HTMLElement).getByText(/176 véhicules comptés/)).toBeInTheDocument()
    expect(screen.getByLabelText('Votre question')).toHaveValue(
      'Que peux-tu me dire sur les 176 véhicules comptés dans carrefour_maarif.mp4 ?',
    )

    await user.click(removeButton)
    expect(screen.queryByRole('button', { name: 'Retirer' })).not.toBeInTheDocument()
  })

  it('aucun HTML injecté : un texte avec balise <script> reste affiché tel quel', async () => {
    const user = userEvent.setup()
    const conversation = renderAssistant()

    const question = 'Question <script>window.__hacked = true</script> ?'
    await user.type(screen.getByLabelText('Votre question'), question)
    await user.click(screen.getByLabelText('Envoyer'))

    expect(await conversation.findByText(question)).toBeInTheDocument()
    expect(document.querySelectorAll('script').length).toBe(0)
  })

  it('copier : copie la réponse et les sources dans le presse-papiers', async () => {
    // userEvent.setup() installe son propre stub de presse-papiers (lecture via
    // navigator.clipboard.readText()) : pas besoin de le remplacer nous-mêmes.
    const user = userEvent.setup()
    const conversation = renderAssistant()

    await user.type(screen.getByLabelText('Votre question'), 'Les camions peuvent-ils circuler en centre-ville ?')
    await user.click(screen.getByLabelText('Envoyer'))
    await conversation.findByText(/Art\. 64/, {}, { timeout: 3000 })

    await user.click(conversation.getByRole('button', { name: 'Copier' }))
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain('Sources :')
    expect(copied).toContain('Art. 64')
  })
})
