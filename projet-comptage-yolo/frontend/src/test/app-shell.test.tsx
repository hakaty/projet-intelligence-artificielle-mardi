import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from './test-utils'

describe('AppShell', () => {
  it('affiche une page 404 pour une route inconnue', () => {
    renderApp('/cette-route-n-existe-pas')
    expect(screen.getByText('404 · Page introuvable')).toBeInTheDocument()
  })

  it("n'affiche pas la barre latérale sur /connexion", () => {
    renderApp('/connexion')
    expect(screen.queryByRole('navigation', { name: 'Navigation' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('redirige vers /connexion pour une route protégée sans connexion', () => {
    renderApp('/analyse')
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })
})
