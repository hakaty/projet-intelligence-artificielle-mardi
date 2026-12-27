import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

test('vidéo jusqu’aux résultats puis export CSV', async ({ page }) => {
  await login(page)

  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'carrefour-test.mp4'))
  await page.getByRole('button', { name: /Continuer : placer la ligne/ }).click()
  await page.getByRole('button', { name: 'Lancer le comptage' }).click()

  await expect(page).toHaveURL(/\/resultats\/[^/]+$/, { timeout: 15_000 })
  await expect(page.getByText('Total des véhicules')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exporter CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.csv$/)
})

test('mock « actuel » (CountOut seul) : pas de graphique de passages ni de vitesse', async ({ page }) => {
  // Navigation directe (page.goto) vers une route protégée : perd le jeton (gardé en
  // mémoire, jamais localStorage) ; ProtectedRoute renvoie vers /connexion puis, une fois
  // connecté, vers la page demandée (voir e2e/navigation.spec.ts).
  await page.goto('/resultats/mock-job-carrefour-maarif')
  await expect(page).toHaveURL(/\/connexion$/)
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/resultats\/mock-job-carrefour-maarif$/)

  await expect(page.getByRole('heading', { name: 'Répartition par classe' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Passages par tranche de 10 s' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Vitesse estimée' })).toHaveCount(0)
})

test('image : cliquer une boîte met en évidence la ligne du tableau', async ({ page }) => {
  await login(page)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'trafic-test.png'))
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()
  await expect(page).toHaveURL(/\/resultats\/image\/[^/]+$/)

  const firstBoxButton = page.locator('button[aria-label]').filter({ hasText: /\d\.\d{2}/ }).first()
  await firstBoxButton.click()

  const highlightedRow = page.locator('button').filter({ has: page.locator('text=#1') })
  await expect(highlightedRow).toBeVisible()
})

test('image : téléchargement de l’image annotée', async ({ page }) => {
  await login(page)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'trafic-test.png'))
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()
  await expect(page).toHaveURL(/\/resultats\/image\/[^/]+$/)

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Image annotée' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.png$/)
})

test('image en hauteur : les boîtes restent sur le rectangle réel de l’image (object-contain)', async ({ page }) => {
  await login(page)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'trafic-portrait.png'))
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()
  await expect(page).toHaveURL(/\/resultats\/image\/[^/]+$/)

  const container = page.locator('[aria-label="Image annotée"] > div').first()
  const overlay = page.getByTestId('image-overlay')
  await expect(overlay).toBeVisible()

  const containerBox = await container.boundingBox()
  const overlayBox = await overlay.boundingBox()
  if (!containerBox || !overlayBox) throw new Error('Rectangles introuvables')

  // Image portrait (360×640) dans un conteneur 16:9 : pillarbox horizontal, l'overlay (et
  // donc les boîtes) doit occuper toute la hauteur mais une largeur bien plus petite, centrée.
  expect(overlayBox.height).toBeCloseTo(containerBox.height, 0)
  expect(overlayBox.width).toBeLessThan(containerBox.width * 0.8)
  const leftMargin = overlayBox.x - containerBox.x
  const rightMargin = containerBox.x + containerBox.width - (overlayBox.x + overlayBox.width)
  expect(Math.abs(leftMargin - rightMargin)).toBeLessThan(2)

  // Une des boîtes de détection doit rester à l'intérieur du rectangle de l'image (pas
  // dans les bandes vides latérales), preuve que le positionnement suit l'image réelle.
  const firstBoxButton = page.locator('button[aria-label]').filter({ hasText: /\d\.\d{2}/ }).first()
  const detectionBox = await firstBoxButton.boundingBox()
  if (!detectionBox) throw new Error('Boîte de détection introuvable')
  expect(detectionBox.x).toBeGreaterThanOrEqual(overlayBox.x - 1)
  expect(detectionBox.x + detectionBox.width).toBeLessThanOrEqual(overlayBox.x + overlayBox.width + 1)
})
