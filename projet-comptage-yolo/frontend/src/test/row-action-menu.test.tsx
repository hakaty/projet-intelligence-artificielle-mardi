import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RowActionMenu } from '@/components/admin/row-action-menu'

function renderMenu() {
  const onModifier = vi.fn()
  const onSupprimer = vi.fn()
  render(
    <RowActionMenu
      label="Actions pour test@x.ma"
      actions={[
        { label: 'Modifier', onSelect: onModifier },
        { label: 'Réinitialiser le mot de passe', onSelect: vi.fn() },
        { label: 'Désactiver', onSelect: vi.fn() },
        { label: 'Supprimer', onSelect: onSupprimer, destructive: true, disabled: true, disabledReason: 'Protégé' },
      ]}
    />,
  )
  return { onModifier, onSupprimer }
}

describe('RowActionMenu', () => {
  it('Entrée ouvre le menu et place le focus sur le premier élément', async () => {
    const user = userEvent.setup()
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Actions pour test@x.ma' })
    trigger.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Modifier' })).toHaveFocus()
  })

  it('les flèches déplacent le focus entre les éléments', async () => {
    const user = userEvent.setup()
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Actions pour test@x.ma' })
    trigger.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{ArrowDown}')

    expect(screen.getByRole('menuitem', { name: 'Réinitialiser le mot de passe' })).toHaveFocus()
  })

  it('Échap ferme le menu et rend le focus au bouton déclencheur', async () => {
    const user = userEvent.setup()
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Actions pour test@x.ma' })
    trigger.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('un élément désactivé ne déclenche pas son action au clic', async () => {
    const user = userEvent.setup()
    const { onSupprimer } = renderMenu()
    await user.click(screen.getByRole('button', { name: 'Actions pour test@x.ma' }))
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }))

    expect(onSupprimer).not.toHaveBeenCalled()
  })

  it('cliquer un élément actif ferme le menu et déclenche son action', async () => {
    const user = userEvent.setup()
    const { onModifier } = renderMenu()
    await user.click(screen.getByRole('button', { name: 'Actions pour test@x.ma' }))
    await user.click(screen.getByRole('menuitem', { name: 'Modifier' }))

    expect(onModifier).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
