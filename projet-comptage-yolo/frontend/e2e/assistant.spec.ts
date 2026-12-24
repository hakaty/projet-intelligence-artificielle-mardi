import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

/** Le jeton ne vit qu'en mémoire (jamais localStorage) : on reste en navigation
 * client (liens React Router), jamais `page.goto` vers une route protégée après connexion. */
async function goToAssistant(page: Page) {
  await page.getByRole('link', { name: 'Assistant' }).click()
  await expect(page).toHaveURL(/\/assistant$/)
}

test('question sourcée : réponse avec sources, clic sur une pastille met en évidence la carte', async ({ page }) => {
  await login(page)
  await goToAssistant(page)

  await page.getByLabel('Votre question').fill('Les poids lourds peuvent-ils circuler en centre-ville à 18 h ?')
  await page.getByLabel('Envoyer').click()

  await expect(page.getByText('Art. 64')).toBeVisible({ timeout: 5000 })
  await expect(page.getByText('2 sources citées', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Voir la source 1' }).click()
  const firstSource = page.getByText('Art. 64').locator('xpath=ancestor::button[1]')
  await expect(firstSource).toHaveAttribute('aria-pressed', 'true')
})

test('abstention : badge « Pas de source assez pertinente », aucune source inventée', async ({ page }) => {
  await login(page)
  await goToAssistant(page)

  await page.getByLabel('Votre question').fill("Quelle est l'amende pour un véhicule sans autorisation ?")
  await page.getByLabel('Envoyer').click()

  await expect(page.getByText('Pas de source assez pertinente', { exact: true })).toBeVisible({ timeout: 5000 })
})

test('depuis Résultats : carte « Lié à l\'analyse », question pré-remplie', async ({ page }) => {
  // Navigation directe (page.goto) vers une route protégée : perd le jeton, ProtectedRoute
  // renvoie vers /connexion puis, une fois connecté, vers la page demandée (voir
  // e2e/navigation.spec.ts et e2e/resultats.spec.ts pour le même motif).
  await page.goto('/resultats/mock-job-carrefour-maarif')
  await expect(page).toHaveURL(/\/connexion$/)
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/resultats\/mock-job-carrefour-maarif$/)

  await page.getByRole('link', { name: /Interroger l'assistant sur ces résultats/ }).click()
  await expect(page).toHaveURL(/\/assistant$/)

  await expect(page.getByText('carrefour_maarif.mp4', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Votre question')).not.toBeEmpty()

  await page.getByRole('button', { name: 'Retirer' }).click()
  await expect(page.getByRole('button', { name: 'Retirer' })).toHaveCount(0)
})

test('dictée mock : le micro transcrit une question d\'exemple dans le champ', async ({ page, context }) => {
  await context.grantPermissions(['microphone'])
  await login(page)
  await goToAssistant(page)

  const micButton = page.getByLabel('Parler (maintenir pour enregistrer)')
  await micButton.click()
  await expect(page.getByText('Je vous écoute…')).toBeVisible()

  await page.getByLabel("Terminer l'enregistrement").click()
  await expect(page.getByText('Transcription en cours…')).toBeVisible()

  await expect(page.getByLabel('Votre question')).toHaveValue(/bus/, { timeout: 5000 })
})

test('navigation clavier : Tab atteint le micro puis le bouton Envoyer', async ({ page }) => {
  await login(page)
  await goToAssistant(page)

  const question = page.getByLabel('Votre question')
  await question.fill('Priorité au rond-point ?')
  await question.focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Parler (maintenir pour enregistrer)')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Envoyer')).toBeFocused()
})
