import { expect, type Page, test } from '@playwright/test'

async function fillLoginForm(page: Page, email: string, password: string) {
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/connexion')
  await fillLoginForm(page, email, password)
}

test('route protégée sans connexion redirige vers /connexion', async ({ page }) => {
  await page.goto('/analyse')
  await expect(page).toHaveURL(/\/connexion$/)
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
})

test('connexion (mock) ouvre /analyse sans erreur console', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await login(page, 'user@demo.local', 'demo-user-2026')

  await expect(page).toHaveURL(/\/analyse$/)
  await expect(page.getByRole('heading', { name: 'Nouvelle analyse' })).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('navigation vers /historique au clavier', async ({ page }) => {
  await login(page, 'user@demo.local', 'demo-user-2026')

  const historiqueLink = page.getByRole('link', { name: 'Historique' })
  await historiqueLink.focus()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/historique$/)
  await expect(page.getByRole('heading', { name: 'Historique' })).toBeVisible()
})

test('un compte "user" sur /admin/comptes obtient Accès refusé', async ({ page }) => {
  // Le jeton n'existe qu'en mémoire : une navigation directe vers /admin/comptes recharge la
  // page, perd le jeton, et ProtectedRoute renvoie vers /connexion (avec la page demandée en
  // mémoire). On se reconnecte : ConnexionPage renvoie alors vers /admin/comptes, et
  // AdminRoute redirige vers /interdit puisque le rôle n'est pas admin.
  await page.goto('/admin/comptes')
  await expect(page).toHaveURL(/\/connexion$/)
  await fillLoginForm(page, 'user@demo.local', 'demo-user-2026')

  await expect(page).toHaveURL(/\/interdit$/)
  await expect(
    page.getByRole('heading', { name: 'Cette page est réservée aux administrateurs' }),
  ).toBeVisible()
})

test('un compte "admin" voit la section Administration', async ({ page }) => {
  await login(page, 'admin@demo.local', 'demo-admin-2026')

  await expect(page.getByRole('navigation', { name: 'Navigation' })).toContainText('Comptes')
})

test('déconnexion ramène vers /connexion', async ({ page }) => {
  await login(page, 'user@demo.local', 'demo-user-2026')
  await expect(page).toHaveURL(/\/analyse$/)

  await page.getByRole('button', { name: 'Se déconnecter' }).click()

  await expect(page).toHaveURL(/\/connexion$/)
})
