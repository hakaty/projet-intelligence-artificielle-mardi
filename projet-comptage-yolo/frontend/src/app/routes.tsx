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
export const comingSoonRoutes: ComingSoonRoute[] = [
  { path: '/analyse', breadcrumb: 'Analyse / Étape 1 sur 3 : choisir le média', title: 'Nouvelle analyse' },
  { path: '/cameras', breadcrumb: 'Analyse', title: 'Caméras 511NY' },
  { path: '/analyse/reglages', breadcrumb: 'Analyse / Étape 2 sur 3 : ligne et réglages', title: 'Ligne et réglages' },
  { path: '/analyse/:jobId', breadcrumb: 'Analyse / Étape 3 sur 3 : comptage', title: 'Comptage en cours' },
  { path: '/resultats/:jobId', breadcrumb: 'Résultats', title: "Résultats de l'analyse" },
  { path: '/resultats/image/:id', breadcrumb: 'Résultats', title: "Résultat de l'image" },
  { path: '/historique', breadcrumb: 'Historique', title: 'Historique' },
  { path: '/assistant', breadcrumb: 'Assistant', title: 'Assistant' },
  // /interdit a un écran dédié (InterditPage) depuis F02 : plus une page « À venir ».
  { path: '/admin/comptes', breadcrumb: 'Administration', title: 'Comptes' },
  { path: '/admin/corpus', breadcrumb: 'Administration', title: 'Corpus RAG' },
  { path: '/admin/supervision', breadcrumb: 'Administration', title: 'Supervision' },
]
