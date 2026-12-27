import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from './test-utils'

async function loginAsAdmin(path = '/admin/comptes') {
  renderApp(path)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Adresse e-mail'), 'admin@demo.local')
  await user.type(screen.getByLabelText('Mot de passe'), 'demo-admin-2026')
  await user.click(screen.getByRole('button', { name: /se connecter/i }))
  expect(await screen.findByRole('heading', { name: 'Comptes' })).toBeInTheDocument()
  // Le squelette de chargement affiche aussi ce titre : on attend la recherche, qui
  // n'existe que dans l'état chargé, pour être sûr que les comptes sont affichés.
  await screen.findByLabelText('Rechercher un compte')
  return user
}

function rowFor(email: string): HTMLElement {
  return screen.getByText(email).closest('div.grid') as HTMLElement
}

describe('AdminComptesPage', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_USE_MOCKS', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('affiche les comptes avec avatars, badges de rôle et de statut', async () => {
    await loginAsAdmin()

    expect(screen.getByText('admin@demo.local')).toBeInTheDocument()
    expect(screen.getByText('stage@commune-rabat.ma')).toBeInTheDocument()
    const inactiveRow = rowFor('stage@commune-rabat.ma')
    expect(within(inactiveRow).getByText('Inactif')).toBeInTheDocument()
  })

  it('crée un nouveau compte', async () => {
    const user = await loginAsAdmin()

    await user.click(screen.getByRole('button', { name: 'Créer un compte' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    // « Nom complet » : champ désactivé, pas encore géré par l'API (ne pas l'envoyer).
    expect(screen.getByLabelText(/Nom complet/)).toBeDisabled()

    await user.type(screen.getByLabelText('Adresse e-mail'), 'nouveau@commune-fes.ma')
    await user.click(screen.getByRole('button', { name: 'Générer un mot de passe' }))
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // 14 comptes désormais : le nouveau est sur la page 2 (pagination 10/page).
    await user.click(await screen.findByRole('button', { name: 'Page suivante' }))
    expect(await screen.findByText('nouveau@commune-fes.ma')).toBeInTheDocument()
  })

  it('désactive puis réactive un compte', async () => {
    const user = await loginAsAdmin()

    const row = rowFor('malak@projet-s2.ma')
    await user.click(within(row).getByRole('button', { name: /Actions pour/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Désactiver' }))

    expect(screen.getByRole('dialog')).toHaveTextContent('Désactiver ce compte ?')
    await user.click(screen.getByRole('button', { name: 'Désactiver' }))

    await waitFor(() => expect(within(rowFor('malak@projet-s2.ma')).getByText('Inactif')).toBeInTheDocument())
    const updatedRow = rowFor('malak@projet-s2.ma')

    await user.click(within(updatedRow).getByRole('button', { name: /Actions pour/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Activer' }))
    await user.click(screen.getByRole('button', { name: 'Réactiver' }))

    await waitFor(() => expect(within(rowFor('malak@projet-s2.ma')).getByText('Actif')).toBeInTheDocument())
  })

  it('supprime un compte après confirmation', async () => {
    const user = await loginAsAdmin()

    const row = rowFor('stage@commune-rabat.ma')
    await user.click(within(row).getByRole('button', { name: /Actions pour/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }))
    await user.click(screen.getByRole('button', { name: 'Supprimer' }))

    await waitFor(() => expect(screen.queryByText('stage@commune-rabat.ma')).not.toBeInTheDocument())
  })

  it('le mot de passe réinitialisé ne s’affiche qu’une seule fois', async () => {
    const user = await loginAsAdmin()

    const row = rowFor('malak@projet-s2.ma')
    await user.click(within(row).getByRole('button', { name: /Actions pour/ }))
    await user.click(screen.getByRole('menuitem', { name: 'Réinitialiser le mot de passe' }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Mot de passe réinitialisé')
    const passwordField = within(dialog).getByText(/^[A-Za-z0-9!@#$%?]{8,}$/)
    expect(passwordField).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByText('Mot de passe réinitialisé')).not.toBeInTheDocument()
  })

  it('ne peut pas désactiver ni supprimer son propre compte', async () => {
    const user = await loginAsAdmin()

    const row = rowFor('admin@demo.local')
    await user.click(within(row).getByRole('button', { name: /Actions pour/ }))

    expect(screen.getByRole('menuitem', { name: 'Désactiver' })).toBeDisabled()
    expect(screen.getByRole('menuitem', { name: 'Supprimer' })).toBeDisabled()
  })

  it('pagine à 10 comptes par page', async () => {
    const user = await loginAsAdmin()

    expect(screen.getByText(/10 comptes sur 13/)).toBeInTheDocument()
    expect(screen.queryByText('lamia@commune-tetouan.ma')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Page suivante' }))
    expect(await screen.findByText('lamia@commune-tetouan.ma')).toBeInTheDocument()
    expect(screen.queryByText('admin@demo.local')).not.toBeInTheDocument()
  })

  it('aucun compte ne correspond à une recherche impossible', async () => {
    const user = await loginAsAdmin()

    await user.type(screen.getByLabelText('Rechercher un compte'), 'zzz-introuvable-zzz')
    expect(await screen.findByText('Aucun compte ne correspond à ces filtres')).toBeInTheDocument()
  })
})
