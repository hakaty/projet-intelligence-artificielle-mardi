import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

async function goToCompletHistorique(page: Page) {
  await login(page)
  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(page).toHaveURL(/\/historique$/)
  await page.getByRole('link', { name: 'complet' }).click()
  await expect(page).toHaveURL(/\/historique\?mock=complet$/)
  // Marqueur propre au jeu complet (absent du jeu actuel, 6 lignes seulement) : attendre
  // qu'il soit visible garantit que le rendu a bien basculé avant d'interagir.
  // Chaque ligne existe en deux variantes (carte mobile / grille ordinateur, une seule
  // affichée selon la largeur) à l'intérieur du même lien : on cible le lien.
  await expect(page.locator('a', { hasText: 'rond_point_hassan2.jpg' })).toBeVisible()
}

test('filtrer "Vidéos" puis ouvrir une ligne mène à /resultats/:jobId', async ({ page }) => {
  await goToCompletHistorique(page)

  await page.getByRole('tab', { name: /Vidéos/ }).click()
  const videoRow = page.locator('a', { hasText: 'carrefour_maarif.mp4' })
  await expect(videoRow).toBeVisible()
  await videoRow.click()

  await expect(page).toHaveURL(/\/resultats\/hist-carrefour-maarif$/)
})

test('une ligne en échec propose Réessayer vers /analyse', async ({ page }) => {
  await goToCompletHistorique(page)

  const failedRow = page.locator('a', { hasText: 'autoroute_A1.mp4' })
  await expect(failedRow).toContainText('Réessayer')
  await failedRow.click()

  await expect(page).toHaveURL(/\/analyse$/)
})

test('aucun résultat pour une recherche impossible : Effacer les filtres', async ({ page }) => {
  await goToCompletHistorique(page)

  await page.getByLabel('Rechercher').fill('zzz-introuvable-zzz')
  await expect(page.getByText('Aucun résultat pour ces filtres')).toBeVisible()

  await page.getByRole('button', { name: 'Effacer les filtres' }).click()
  await expect(page.getByLabel('Rechercher')).toHaveValue('')
  await expect(page.locator('a', { hasText: 'carrefour_maarif.mp4' })).toBeVisible()
})

test('navigation clavier : Tab puis Entrée ouvre la ligne ciblée', async ({ page }) => {
  await goToCompletHistorique(page)

  await page.getByRole('tab', { name: /Vidéos/ }).click()
  const videoRow = page.locator('a', { hasText: 'carrefour_maarif.mp4' })
  await videoRow.focus()
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/resultats\/hist-carrefour-maarif$/)
})
