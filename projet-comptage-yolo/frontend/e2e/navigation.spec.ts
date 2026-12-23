import { expect, test } from '@playwright/test'

test('/analyse s\'ouvre sans erreur console', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await page.goto('/analyse')

  await expect(page.getByRole('heading', { name: 'Nouvelle analyse' })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('navigation vers /historique au clavier', async ({ page }) => {
  await page.goto('/analyse')

  const historiqueLink = page.getByRole('link', { name: 'Historique' })
  await historiqueLink.focus()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/historique$/)
  await expect(page.getByRole('heading', { name: 'Historique' })).toBeVisible()
})
