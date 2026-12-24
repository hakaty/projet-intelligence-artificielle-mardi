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
// /analyse, /cameras, /analyse/reglages, /analyse/:jobId (F03), /resultats/:jobId et
// /resultats/image/:id (F04) ont leur écran dédié : plus des pages « À venir ».
export const comingSoonRoutes: ComingSoonRoute[] = [
  { path: '/historique', breadcrumb: 'Historique', title: 'Historique' },
  { path: '/assistant', breadcrumb: 'Assistant', title: 'Assistant' },
  // /interdit a un écran dédié (InterditPage) depuis F02 : plus une page « À venir ».
  { path: '/admin/comptes', breadcrumb: 'Administration', title: 'Comptes' },
  { path: '/admin/corpus', breadcrumb: 'Administration', title: 'Corpus RAG' },
  { path: '/admin/supervision', breadcrumb: 'Administration', title: 'Supervision' },
]
