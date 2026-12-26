/** Point médian décoratif (listes « A · B · C »). Le glyphe « · » (U+00B7) d'Overpass a une
 * largeur d'avance quasi nulle (mesuré : boîte de 0px alors que l'encre fait ~3px) : son
 * encre déborde entièrement à droite d'une boîte qui ne lui réserve aucune place, d'où
 * l'effet « collé » au mot suivant, qu'aucune marge ne peut corriger. On le dessine donc
 * avec une police système (Segoe UI/Arial/…), dont le « · » a une avance normale et
 * correctement centrée ; les marges gèrent l'espacement avec le texte voisin.
 * `aria-hidden` : purement visuel, le texte autour porte déjà le sens. */
export function Sep() {
  return (
    <span
      aria-hidden="true"
      className="mx-[0.35em] inline-block"
      style={{ fontFamily: "system-ui, 'Segoe UI', Arial, sans-serif" }}
    >
      ·
    </span>
  )
}
