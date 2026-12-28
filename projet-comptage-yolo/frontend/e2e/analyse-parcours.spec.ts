import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

async function login(page: import('@playwright/test').Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

test('vidéo → ligne déplacée → lancer → progression → résultats', async ({ page }) => {
  await login(page)

  await page
    .getByLabel('Déposer un fichier')
    .setInputFiles(path.join(fixturesDir, 'carrefour-test.mp4'))
  await expect(page.getByText('carrefour-test.mp4', { exact: false })).toBeVisible()

  await page.getByRole('button', { name: /Continuer : placer la ligne/ }).click()
  await expect(page).toHaveURL(/\/analyse\/reglages$/)
  await expect(page.getByRole('heading', { name: 'Ligne et réglages' })).toBeVisible()

  const leftHandle = page.getByLabel('Poignée gauche de la ligne de comptage')
  await expect(leftHandle).toBeVisible()
  const box = await leftHandle.boundingBox()
  if (!box) throw new Error('Poignée introuvable')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y - 20, { steps: 5 })
  await page.mouse.up()

  await page.getByRole('button', { name: 'Lancer le comptage' }).click()

  await expect(page).toHaveURL(/\/analyse\/[^/]+$/)
  await expect(page.getByRole('heading', { name: 'Comptage en cours' })).toBeVisible()

  await expect(page).toHaveURL(/\/resultats\/[^/]+$/, { timeout: 15_000 })
})

test('vidéo en échec affiche Réessayer et relance un job', async ({ page }) => {
  await login(page)

  await page
    .getByLabel('Déposer un fichier')
    .setInputFiles(path.join(fixturesDir, 'carrefour-echec.mp4'))
  await page.getByRole('button', { name: /Continuer : placer la ligne/ }).click()
  await page.getByRole('button', { name: 'Lancer le comptage' }).click()

  const firstJobUrl = await page.waitForURL(/\/analyse\/[^/]+$/).then(() => page.url())
  await expect(page.getByRole('heading', { name: 'Comptage interrompu' })).toBeVisible({ timeout: 15_000 })

  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page).toHaveURL(/\/analyse\/[^/]+$/)
  expect(page.url()).not.toBe(firstJobUrl)
})

test('image → résultat image direct', async ({ page }) => {
  await login(page)

  await page
    .getByLabel('Déposer un fichier')
    .setInputFiles(path.join(fixturesDir, 'trafic-test.png'))
  await expect(page.getByRole('button', { name: /Continuer : analyser l.image/ })).toBeEnabled()
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()

  await expect(page).toHaveURL(/\/resultats\/image\/[^/]+$/)
})

test('caméra : sélection puis enregistrement mène au résultat vidéo', async ({ page }) => {
  await login(page)
  // Navigation en mémoire (lien), pas page.goto : un rechargement complet perdrait le
  // jeton (gardé uniquement en mémoire, jamais dans localStorage).
  await page.getByRole('link', { name: 'Caméras en direct' }).click()
  await expect(page.getByRole('heading', { name: 'Caméras en direct' })).toBeVisible()

  await page.getByRole('button', { name: /I-495/ }).click()
  await page.getByRole('button', { name: /Enregistrer \d+ s et compter/ }).click()

  await expect(page).toHaveURL(/\/resultats\/[^/]+$/, { timeout: 15_000 })
})
