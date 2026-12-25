import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

// Régression F08→F10 : le glyphe « · » d'Overpass n'a pas d'approche propre et paraît
// écrasé contre le texte voisin. Le composant <Sep /> (voir src/components/ui/sep.tsx)
// corrige ça par une marge CSS ; ce test mesure que l'écart obtenu est net (≥ 3px) et
// symétrique (écart avant ≈ écart après, à moins de 2px près) sur le fil d'Ariane réel.
test("point médian du fil d'Ariane (Résultats) : espacement net et symétrique", async ({ page }) => {
  await login(page)
  await page.getByRole('link', { name: 'Résultats' }).click()
  await page.getByRole('link', { name: 'complet', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: /carrefour_maarif\.mp4/ })).toBeVisible()

  const breadcrumb = page.getByTestId('breadcrumb')
  await expect(breadcrumb).toBeVisible()

  // <Sep /> s'intercale entre de simples nœuds texte (pas des <span>, pour ne pas casser
  // les correspondances de texte ailleurs dans l'app) : on mesure leur rectangle avec
  // Range.getBoundingClientRect(), sans toucher au DOM ni au composant.
  const gaps = await breadcrumb.evaluate((el) => {
    const children = Array.from(el.childNodes)
    function rectOf(node: ChildNode | undefined): DOMRect | null {
      if (!node) return null
      if (node.nodeType === Node.TEXT_NODE) {
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getBoundingClientRect()
      }
      return (node as HTMLElement).getBoundingClientRect()
    }
    return children
      .map((node, index) => ({ node, index }))
      .filter(({ node }) => node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).getAttribute('aria-hidden') === 'true')
      .map(({ node, index }) => {
        const sepBox = (node as HTMLElement).getBoundingClientRect()
        const prevBox = rectOf(children[index - 1])
        const nextBox = rectOf(children[index + 1])
        return {
          before: prevBox ? sepBox.left - prevBox.right : null,
          after: nextBox ? nextBox.left - sepBox.right : null,
        }
      })
  })

  expect(gaps.length).toBeGreaterThan(0)
  for (const gap of gaps) {
    expect(gap.before, 'écart avant le point médian').not.toBeNull()
    expect(gap.after, 'écart après le point médian').not.toBeNull()
    expect(gap.before as number).toBeGreaterThanOrEqual(3)
    expect(gap.after as number).toBeGreaterThanOrEqual(3)
    expect(Math.abs((gap.before as number) - (gap.after as number))).toBeLessThan(2)
  }
})
