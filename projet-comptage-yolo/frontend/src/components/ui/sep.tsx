/** Point médian décoratif (listes « A · B · C »). Le glyphe « · » de la police
 * Overpass n'a pas d'approche propre ; cet espacement par marge CSS compense
 * sans dépendre d'un correctif de police. `aria-hidden` : purement visuel, le
 * texte autour porte déjà le sens. */
export function Sep() {
  return (
    <span aria-hidden="true" className="mx-[0.35em] inline-block">
      ·
    </span>
  )
}
