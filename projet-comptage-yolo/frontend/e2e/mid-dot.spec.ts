import { expect, test, type Page } from '@playwright/test'

async function login(page: Page) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('user@demo.local')
  await page.getByLabel('Mot de passe', { exact: true }).fill('demo-user-2026')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(/\/analyse$/)
}

// Régression F08→F09a : le glyphe « · » d'Overpass a une largeur d'avance quasi nulle (mesuré :
// boîte de 0px, encre d'environ 3px) — son encre déborde donc entièrement hors d'une boîte qui
// ne lui réserve aucune place, et des marges symétriques (<Sep/>) ne peuvent pas la recentrer.
// <Sep/> dessine maintenant ce caractère avec une police système à l'avance normale et centrée
// (voir src/components/ui/sep.tsx).
//
// Mesure : `CanvasRenderingContext2D.measureText` avec la police calculée de l'élément donne
// `actualBoundingBoxLeft/Right`, les distances réelles de l'ENCRE autour du point d'ancrage —
// contrairement à `getBoundingClientRect`, qui ne renvoie que la boîte d'avance (0px pour le
// glyphe cassé, ce qui masquerait le problème). On localise ainsi le centre de l'encre sur la
// page, et on le compare au centre géométrique de l'espace entre les deux mots voisins :
// mesuré ~0,1px une fois corrigé contre ~1,5px avant (glyphe Overpass, boîte nulle) — seuil à
// 1px pour détecter la régression de façon fiable (le seuil de 2px ne suffirait pas ici).
test("point médian du fil d'Ariane (Résultats) : l'encre du glyphe est centrée entre les mots", async ({
  page,
}) => {
  await login(page)
  await page.getByRole('link', { name: 'Résultats' }).click()
  await page.getByRole('link', { name: 'complet', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: /carrefour_maarif\.mp4/ })).toBeVisible()

  const breadcrumb = page.getByTestId('breadcrumb')
  await expect(breadcrumb).toBeVisible()

  const measurements = await breadcrumb.evaluate((el) => {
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

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D

    return children
      .map((node, index) => ({ node, index }))
      .filter(({ node }) => node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).getAttribute('aria-hidden') === 'true')
      .map(({ node, index }) => {
        const sepEl = node as HTMLElement
        const sepRect = sepEl.getBoundingClientRect()
        const style = getComputedStyle(sepEl)
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const metrics = ctx.measureText(sepEl.textContent ?? '·')
        // Avec textAlign par défaut ("left") et textBaseline par défaut, le point d'ancrage
        // (x=0 du dessin) est au bord gauche de la boîte d'avance : l'encre s'étend de
        // -actualBoundingBoxLeft à +actualBoundingBoxRight autour de cette ancre.
        const inkCenterFromOrigin = (metrics.actualBoundingBoxRight - metrics.actualBoundingBoxLeft) / 2
        const inkCenterX = sepRect.left + inkCenterFromOrigin

        const prevRect = rectOf(children[index - 1])
        const nextRect = rectOf(children[index + 1])
        const gapCenter = prevRect && nextRect ? (prevRect.right + nextRect.left) / 2 : null

        return {
          inkCenterX,
          gapCenter,
          diff: gapCenter !== null ? Math.abs(inkCenterX - gapCenter) : null,
        }
      })
  })

  expect(measurements.length).toBeGreaterThan(0)
  for (const m of measurements) {
    expect(m.gapCenter, 'centre de l’espace entre les deux mots').not.toBeNull()
    expect(m.diff as number).toBeLessThan(1)
  }
})
