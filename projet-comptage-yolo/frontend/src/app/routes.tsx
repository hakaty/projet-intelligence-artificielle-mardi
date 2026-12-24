export interface ComingSoonRoute {
  path: string
  breadcrumb: string
  title: string
}

/**
 * Toutes les routes du tableau « Écrans → capture → route → API » de CLAUDE.md.
 * F01 ne livre que le squelette : chaque route affiche une page « À venir »
 * avec le bon fil d'Ariane et le bon titre ; le contenu arrive écran par écran
 * dans les tâches suivantes (F02…).
 */
// /analyse, /cameras, /analyse/reglages, /analyse/:jobId (F03), /resultats/:jobId,
// /resultats/image/:id (F04), /historique (F05), /assistant (F06) et les trois écrans
// /admin/* (F07) ont leur écran dédié : plus de pages « À venir ».
// /interdit a un écran dédié (InterditPage) depuis F02 : plus une page « À venir ».
export const comingSoonRoutes: ComingSoonRoute[] = []
