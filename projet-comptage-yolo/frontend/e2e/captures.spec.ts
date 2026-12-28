import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// Outil de capture pour `docs/captures_frontend/`, pas un test de régression : exclu de
// la suite normale (voir playwright.config.ts) et lancé uniquement via `npm run captures`.
// Chaque capture vérifie le h1 de l'écran juste avant la prise de vue, pour que le nom du
// fichier corresponde toujours à l'écran réellement affiché (voir F10, section 0).
test.skip(!process.env.PW_CAPTURES, 'Captures de la maquette : lancer via `npm run captures`.')

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'captures_frontend', 'f08')

function capture(file: string) {
  return path.join(outDir, file)
}

async function loginUser(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

async function loginAdmin(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('admin@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-admin-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

async function heading(page: Page, name: string | RegExp) {
  const h1 = page.getByRole('heading', { level: 1, name })
  await expect(h1).toBeVisible()
  return h1
}

async function toggleNightTheme(page: Page) {
  await page.getByRole('button', { name: 'Activer le thème nuit' }).click()
}

async function openMobileDrawerAndGo(page: Page, linkName: string) {
  await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: linkName }).click()
}

test.describe('captures desktop (1440 × 1080)', () => {
  test.use({ viewport: { width: 1440, height: 1080 } })

  test('Historique_mois', async ({ page }) => {
    await loginUser(page)
    await page.getByRole('link', { name: 'Historique' }).click()
    await heading(page, 'Historique')
    await page.getByRole('link', { name: 'complet', exact: true }).click()
    await heading(page, 'Historique')
    await expect(page.getByLabel('Mois précédent')).toBeVisible()
    await page.screenshot({ path: capture('Historique_mois.png') })
  })

  test('Resultats_point_median', async ({ page }) => {
    await loginUser(page)
    await page.getByRole('link', { name: 'Résultats' }).click()
    await heading(page, /./)
    await page.getByRole('link', { name: 'complet', exact: true }).click()
    await heading(page, /carrefour_maarif\.mp4/)
    await page.locator('header').filter({ hasText: 'Résultats' }).screenshot({ path: capture('Resultats_point_median.png') })
  })

  test('AdminCorpus_complet', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Corpus RAG' }).click()
    await heading(page, 'Corpus réglementaire')
    await expect(page.getByRole('heading', { name: 'Réindexation' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Qualité mesurée' })).toBeVisible()
    await page.screenshot({ path: capture('AdminCorpus_complet.png'), fullPage: true })
  })

  test('AdminSupervision_complet', async ({ page }) => {
    await loginAdmin(page)
    await page.getByRole('link', { name: 'Supervision' }).click()
    await heading(page, 'Supervision')
    await expect(page.getByText('Jobs par heure')).toBeVisible()
    await page.waitForTimeout(500)
    await page.screenshot({ path: capture('AdminSupervision_complet.png'), fullPage: true })
  })
})

test.describe('captures mobile (390 × 844) — session utilisateur', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Mobile_Analyse', async ({ page }) => {
    await loginUser(page)
    await heading(page, 'Nouvelle analyse')
    await page.screenshot({ path: capture('Mobile_Analyse_jour.png') })
    await toggleNightTheme(page)
    await page.screenshot({ path: capture('Mobile_Analyse_nuit.png') })
  })

  test('Mobile_Cameras', async ({ page }) => {
    await loginUser(page)
    await openMobileDrawerAndGo(page, 'Caméras en direct')
    await heading(page, 'Caméras en direct')
    await page.screenshot({ path: capture('Mobile_Cameras_jour.png') })
    await toggleNightTheme(page)
    await page.screenshot({ path: capture('Mobile_Cameras_nuit.png') })
  })

  test('Mobile_Historique', async ({ page }) => {
    await loginUser(page)
    await openMobileDrawerAndGo(page, 'Historique')
    await heading(page, 'Historique')
    await page.screenshot({ path: capture('Mobile_Historique_jour.png') })
    await toggleNightTheme(page)
    await heading(page, 'Historique')
    await page.screenshot({ path: capture('Mobile_Historique_nuit.png') })
  })

  test('Mobile_Assistant', async ({ page }) => {
    await loginUser(page)
    await openMobileDrawerAndGo(page, 'Assistant')
    await heading(page, 'Assistant')
    await page.screenshot({ path: capture('Mobile_Assistant_jour.png') })
    await toggleNightTheme(page)
    await page.screenshot({ path: capture('Mobile_Assistant_nuit.png') })
  })
})

test.describe('captures mobile (390 × 844) — session admin', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Mobile_AdminComptes', async ({ page }) => {
    await loginAdmin(page)
    await openMobileDrawerAndGo(page, 'Comptes')
    await heading(page, 'Comptes')
    await page.screenshot({ path: capture('Mobile_AdminComptes_jour.png') })
    await toggleNightTheme(page)
    await heading(page, 'Comptes')
    await page.screenshot({ path: capture('Mobile_AdminComptes_nuit.png') })
  })

  test('Mobile_AdminCorpus', async ({ page }) => {
    await loginAdmin(page)
    await openMobileDrawerAndGo(page, 'Corpus RAG')
    await heading(page, 'Corpus réglementaire')
    await page.screenshot({ path: capture('Mobile_AdminCorpus_jour.png') })
    await toggleNightTheme(page)
    await heading(page, 'Corpus réglementaire')
    await page.screenshot({ path: capture('Mobile_AdminCorpus_nuit.png') })
  })

  test('Mobile_AdminSupervision', async ({ page }) => {
    await loginAdmin(page)
    await openMobileDrawerAndGo(page, 'Supervision')
    await heading(page, 'Supervision')
    await page.screenshot({ path: capture('Mobile_AdminSupervision_jour.png') })
    await toggleNightTheme(page)
    await heading(page, 'Supervision')
    await page.screenshot({ path: capture('Mobile_AdminSupervision_nuit.png') })
  })
})
