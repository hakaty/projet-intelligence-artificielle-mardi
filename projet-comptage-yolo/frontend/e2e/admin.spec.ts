import { expect, test, type Page } from '@playwright/test'

async function loginAsAdmin(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('admin@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-admin-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

test('admin crée un compte', async ({ page }) => {
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Comptes' }).click()
  await expect(page).toHaveURL(/\/admin\/comptes$/)

  await page.getByRole('button', { name: 'Créer un compte' }).click()
  await page.getByLabel('Adresse e-mail').fill('nouveau@commune-fes.ma')
  await page.getByRole('button', { name: 'Générer un mot de passe' }).click()
  await page.getByRole('button', { name: 'Créer le compte' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // 14 comptes désormais : le nouveau est sur la page 2 (pagination 10/page).
  await page.getByRole('button', { name: 'Page suivante' }).click()
  await expect(page.getByText('nouveau@commune-fes.ma')).toBeVisible()
})

test('admin désactive puis réactive un compte', async ({ page }) => {
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Comptes' }).click()
  await expect(page).toHaveURL(/\/admin\/comptes$/)

  const row = page.locator('div.grid', { hasText: 'malak@projet-s2.ma' })
  await row.getByRole('button', { name: /Actions pour/ }).click()
  await page.getByRole('menuitem', { name: 'Désactiver' }).click()
  await page.getByRole('button', { name: 'Désactiver' }).click()

  await expect(row.getByText('Inactif')).toBeVisible()

  await row.getByRole('button', { name: /Actions pour/ }).click()
  await page.getByRole('menuitem', { name: 'Activer' }).click()
  await page.getByRole('button', { name: 'Réactiver' }).click()

  await expect(row.getByText('Actif')).toBeVisible()
})

test('admin supprime un compte avec confirmation', async ({ page }) => {
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Comptes' }).click()
  await expect(page).toHaveURL(/\/admin\/comptes$/)

  const row = page.locator('div.grid', { hasText: 'stage@commune-rabat.ma' })
  await row.getByRole('button', { name: /Actions pour/ }).click()
  await page.getByRole('menuitem', { name: 'Supprimer' }).click()
  await expect(page.getByRole('dialog')).toContainText('Supprimer ce compte ?')
  await page.getByRole('button', { name: 'Supprimer' }).click()

  await expect(page.getByText('stage@commune-rabat.ma')).toHaveCount(0)
})

test('admin ajoute un document au corpus', async ({ page }) => {
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Corpus RAG' }).click()
  await expect(page).toHaveURL(/\/admin\/corpus$/)

  const buffer = Buffer.from('Arrêté municipal de test.')
  await page.getByLabel('Ajouter un document').setInputFiles({
    name: 'arrete-test.txt',
    mimeType: 'text/plain',
    buffer,
  })

  await expect(page.getByText('arrete-test.txt')).toBeVisible()
})

test('admin purge les médias', async ({ page }) => {
  await loginAsAdmin(page)
  await page.getByRole('link', { name: 'Supervision' }).click()
  await expect(page).toHaveURL(/\/admin\/supervision$/)

  await page.getByRole('button', { name: 'Purger maintenant' }).click()
  await expect(page.getByRole('dialog')).toContainText('Purger les médias maintenant ?')
  await page.getByRole('button', { name: 'Purger', exact: true }).click()

  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/^\d+ médias? supprimés?\.$/)).toBeVisible()
})

for (const path of ['/admin/comptes', '/admin/corpus', '/admin/supervision']) {
  test(`utilisateur simple sur ${path} obtient Accès refusé`, async ({ page }) => {
    // Navigation directe (page.goto) vers une route protégée : perd le jeton (gardé en
    // mémoire, jamais localStorage) ; ProtectedRoute renvoie vers /connexion puis, une
    // fois connecté, vers la page demandée — AdminRoute bascule alors vers /interdit.
    await page.goto(path)
    await expect(page).toHaveURL(/\/connexion$/)
    await page.getByLabel('Adresse e-mail').fill('user@demo.local')
    await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
    await page.getByRole('button', { name: 'Se connecter' }).click()

    await expect(page).toHaveURL(/\/interdit$/)
    await expect(page.getByRole('heading', { name: 'Cette page est réservée aux administrateurs' })).toBeVisible()
  })
}
