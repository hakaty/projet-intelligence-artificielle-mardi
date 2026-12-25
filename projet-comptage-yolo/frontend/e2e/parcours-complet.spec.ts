import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

// Parcours complet d'un utilisateur standard, en une seule session (jeton en mémoire,
// jamais de `page.goto` vers une route protégée) : couvre l'enchaînement réel des écrans,
// pas seulement chaque écran isolément (voir les specs dédiées pour les cas particuliers).
test('parcours complet utilisateur : connexion → image → vidéo → résultats → export → historique → assistant → déconnexion', async ({
  page,
}) => {
  test.setTimeout(60_000)

  // 1. Connexion
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)

  // 2. Image → résultat image
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'trafic-test.png'))
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()
  await expect(page).toHaveURL(/\/resultats\/image\/[^/]+$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

  // 3. Retour à l'analyse, vidéo → ligne → comptage → résultats
  await page.locator('#contenu').getByRole('link', { name: 'Nouvelle analyse' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'carrefour-test.mp4'))
  await page.getByRole('button', { name: /Continuer : placer la ligne/ }).click()
  await expect(page).toHaveURL(/\/analyse\/reglages$/)

  const leftHandle = page.getByLabel('Poignée gauche de la ligne de comptage')
  const box = await leftHandle.boundingBox()
  if (!box) throw new Error('Poignée introuvable')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y - 20, { steps: 5 })
  await page.mouse.up()

  await page.getByRole('button', { name: 'Lancer le comptage' }).click()
  await expect(page).toHaveURL(/\/analyse\/[^/]+$/)
  await expect(page).toHaveURL(/\/resultats\/[^/]+$/, { timeout: 15_000 })
  await expect(page.getByText('Total des véhicules')).toBeVisible()

  // 4. Export CSV
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.csv$/)

  // 5. Historique
  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(page).toHaveURL(/\/historique$/)
  await expect(page.getByRole('heading', { name: 'Historique' })).toBeVisible()

  // 6. Assistant : question sourcée
  await page.getByRole('link', { name: 'Assistant' }).click()
  await expect(page).toHaveURL(/\/assistant$/)
  await page.getByLabel('Votre question').fill('Les poids lourds peuvent-ils circuler en centre-ville à 18 h ?')
  await page.getByLabel('Envoyer').click()
  await expect(page.getByText('Art. 64')).toBeVisible({ timeout: 5000 })
  await expect(page.getByText('2 sources citées', { exact: true })).toBeVisible()

  // 7. Déconnexion
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/\/connexion$/)
})
