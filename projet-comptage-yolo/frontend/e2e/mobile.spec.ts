import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

test.use({ viewport: { width: 390, height: 844 } })

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('admin@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-admin-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

async function expectNoHorizontalScroll(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }))
  expect(scrollWidth, `${label} : largeur de contenu (${scrollWidth}) > largeur de viewport (${clientWidth})`).toBeLessThanOrEqual(
    clientWidth,
  )
}

const ROUTES: { label: string; path: RegExp }[] = [
  { label: 'Analyse', path: /\/analyse$/ },
  { label: 'Caméras en direct', path: /\/cameras$/ },
  { label: 'Historique', path: /\/historique$/ },
  { label: 'Assistant', path: /\/assistant$/ },
  { label: 'Comptes', path: /\/admin\/comptes$/ },
  { label: 'Corpus RAG', path: /\/admin\/corpus$/ },
  { label: 'Supervision', path: /\/admin\/supervision$/ },
]

test('mobile (390 × 844) : pas de défilement horizontal sur les écrans principaux', async ({ page }) => {
  test.setTimeout(90_000)
  await login(page)
  await expectNoHorizontalScroll(page, 'Analyse')

  for (const route of ROUTES.slice(1)) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
    await page.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: route.label }).click()
    await expect(page).toHaveURL(route.path)
    await page.waitForLoadState('networkidle')
    await expectNoHorizontalScroll(page, route.label)
  }
})

test('mobile : le tiroir de navigation ouvre, navigue, et Échap le referme', async ({ page }) => {
  await login(page)

  await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  const drawer = page.getByRole('dialog', { name: 'Navigation' })
  await expect(drawer).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(drawer).not.toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvrir le menu' })).toBeFocused()

  await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await page.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: 'Historique' }).click()
  await expect(page).toHaveURL(/\/historique$/)
  await expect(page.getByRole('dialog', { name: 'Navigation' })).not.toBeVisible()
})

test('mobile : la barre de navigation basse mène aux 4 écrans principaux', async ({ page }) => {
  await login(page)

  await page.locator('nav[aria-label="Navigation principale"]').getByRole('link', { name: 'Historique' }).click()
  await expect(page).toHaveURL(/\/historique$/)

  await page.locator('nav[aria-label="Navigation principale"]').getByRole('link', { name: 'Assistant' }).click()
  await expect(page).toHaveURL(/\/assistant$/)

  await page.locator('nav[aria-label="Navigation principale"]').getByRole('link', { name: 'Analyse' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
})

test('mobile : la ligne de comptage reste utilisable au doigt (poignées ≥ 44 px)', async ({ page }) => {
  await login(page)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'carrefour-test.mp4'))
  await page.getByRole('button', { name: /Continuer : placer la ligne/ }).click()

  const handle = page.getByRole('button', { name: /Poignée gauche/ })
  await expect(handle).toBeVisible()
  const box = await handle.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)
})
