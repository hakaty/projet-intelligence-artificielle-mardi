import path from 'node:path'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures')

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('admin@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-admin-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

async function setTheme(page: Page, theme: 'jour' | 'nuit') {
  const isNight = (await page.locator('html').getAttribute('data-theme')) === 'nuit'
  if ((theme === 'nuit') !== isNight) {
    await page.getByRole('button', { name: /Activer le thème/ }).click()
  }
}

/** 0 violation sérieuse ou critique (voir CLAUDE.md, règle contrastes AA) : les
 * violations "mineures"/"modérées" ne bloquent pas ce test, cohérent avec la demande. */
async function expectNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  if (serious.length > 0) {
    console.log(
      `axe (${label}) violations sérieuses/critiques:`,
      JSON.stringify(serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2),
    )
  }
  expect(serious, `axe violations on ${label}`).toEqual([])
}

const SCREENS: { path: string; via: (page: Page) => Promise<void> }[] = [
  { path: '/analyse', via: async (page) => login(page) },
  { path: '/cameras', via: async (page) => page.getByRole('link', { name: 'Caméras en direct' }).click() },
  { path: '/historique', via: async (page) => page.getByRole('link', { name: 'Historique' }).click() },
  { path: '/assistant', via: async (page) => page.getByRole('link', { name: 'Assistant' }).click() },
  { path: '/admin/comptes', via: async (page) => page.getByRole('link', { name: 'Comptes' }).click() },
  { path: '/admin/corpus', via: async (page) => page.getByRole('link', { name: 'Corpus RAG' }).click() },
  { path: '/admin/supervision', via: async (page) => page.getByRole('link', { name: 'Supervision' }).click() },
]

test('accessibilité (axe) : écrans principaux, jour et nuit', async ({ page }) => {
  test.setTimeout(120_000)
  await login(page)

  for (const screen of SCREENS) {
    if (screen.path !== '/analyse') await screen.via(page)
    await expect(page).toHaveURL(new RegExp(`${screen.path.replace(/\//g, '\\/')}$`))
    // Laisse le temps aux requêtes mock (statuts de service, historique...) de résoudre.
    await page.waitForLoadState('networkidle')

    await setTheme(page, 'jour')
    await expectNoSeriousViolations(page, `${screen.path} (jour)`)

    await setTheme(page, 'nuit')
    await expectNoSeriousViolations(page, `${screen.path} (nuit)`)

    await setTheme(page, 'jour')
  }
})

test('accessibilité (axe) : connexion et accès refusé', async ({ page }) => {
  await page.goto('/connexion')
  await expectNoSeriousViolations(page, '/connexion (jour)')
  await setTheme(page, 'nuit')
  await expectNoSeriousViolations(page, '/connexion (nuit)')

  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.goto('/admin/comptes')
  await expect(page).toHaveURL(/\/connexion$/)
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/interdit$/)
  await expectNoSeriousViolations(page, '/interdit (jour)')
})

test('accessibilité (axe) : Résultats vidéo', async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'Historique' }).click()
  await page.getByRole('link', { name: 'complet' }).click()
  await page.getByRole('link', { name: /carrefour_maarif/ }).click()
  await expect(page).toHaveURL(/\/resultats\//)
  await page.waitForLoadState('networkidle')
  await expectNoSeriousViolations(page, '/resultats (jour)')
  await setTheme(page, 'nuit')
  await expectNoSeriousViolations(page, '/resultats (nuit)')
})

test('accessibilité (axe) : Résultat image', async ({ page }) => {
  await login(page)
  await page.getByLabel('Déposer un fichier').setInputFiles(path.join(fixturesDir, 'trafic-test.png'))
  await page.getByRole('button', { name: /Continuer : analyser l.image/ }).click()
  await expect(page).toHaveURL(/\/resultats\/image\//)
  await page.waitForLoadState('networkidle')
  await expectNoSeriousViolations(page, '/resultats/image (jour)')
  await setTheme(page, 'nuit')
  await expectNoSeriousViolations(page, '/resultats/image (nuit)')
})
