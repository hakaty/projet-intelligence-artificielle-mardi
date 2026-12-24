import type { CountOutWithExtras, HealthOut, JobOut, Passage, UserOut } from '@/api/types'

/**
 * Données simulées, au même format que `schemas.py`, reprises de
 * `docs/maquette/sources/*.dc.html`. Mots de passe de démo : usage interne au mock
 * uniquement, jamais affichés à l'écran ni dans la console.
 */

export interface MockAccount {
  user: UserOut
  password: string
  token: string
}

export const MOCK_ACCOUNTS: MockAccount[] = [
  { user: { id: 101, email: 'admin@demo.local', role: 'admin' }, password: 'demo-admin-2026', token: 'mock-token-admin' },
  { user: { id: 102, email: 'user@demo.local', role: 'user' }, password: 'demo-user-2026', token: 'mock-token-user' },
]

export const MOCK_HEALTH: HealthOut = { status: 'ok', version: '0.1.0-mock' }

export const MOCK_USERS: UserOut[] = MOCK_ACCOUNTS.map((account) => account.user)

function countOut(
  total: number,
  byClass: Record<string, number>,
  byDirection: Record<string, number>,
): CountOutWithExtras {
  return { total, by_class: byClass, by_direction: byDirection }
}

/**
 * Répartition « Passages par tranche de 10 s » de `Resultats.dc.html` (15, 18, 22, 16,
 * 14, 19, 24, 20, 17, 11 → somme 176) : on fabrique des passages individuels dont les
 * horodatages tombent dans chaque tranche, pour le graphique recharts.
 */
function buildMockPassages(): Passage[] {
  const perBucket = [15, 18, 22, 16, 14, 19, 24, 20, 17, 11]
  const labels = ['car', 'car', 'car', 'motorcycle', 'bus', 'truck'] as const
  const passages: Passage[] = []
  let id = 0
  perBucket.forEach((count, bucket) => {
    for (let i = 0; i < count; i += 1) {
      const t_s = bucket * 10 + (i / count) * 10
      passages.push({
        t_s: Math.round(t_s * 10) / 10,
        label: labels[id % labels.length],
        direction: id % 2 === 0 ? 'in' : 'out',
      })
      id += 1
    }
  })
  return passages
}

/** Jeu « complet » (F04) : mêmes chiffres que `Resultats.png`, avec tous les champs optionnels. */
export const MOCK_RESULT_COMPLET: CountOutWithExtras = {
  total: 176,
  by_class: { car: 128, motorcycle: 31, bus: 6, truck: 11 },
  by_direction: { in: 97, out: 79 },
  by_class_direction: {
    car: { in: 70, out: 58 },
    motorcycle: { in: 17, out: 14 },
    bus: { in: 4, out: 2 },
    truck: { in: 6, out: 5 },
  },
  passages: buildMockPassages(),
  duration_s: 94,
  processing_s: 41,
  annotated_video_url: '/mock/annotated-sample.mp4',
  speed_kmh: { car: 41, motorcycle: 38, bus: 30, truck: 33 },
}

/** Reprend les lignes de `Historique.dc.html` (dates, fichiers, statuts, total). */
export const MOCK_JOBS: JobOut[] = [
  {
    job_id: 'mock-job-rond-point-hassan2',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(7, { car: 5, motorcycle: 1, bus: 0, truck: 1 }, { in: 4, out: 3 }),
  },
  {
    job_id: 'mock-job-carrefour-maarif',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(176, { car: 132, motorcycle: 28, bus: 6, truck: 10 }, { in: 91, out: 85 }),
  },
  {
    job_id: 'mock-job-i495-48th',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(312, { car: 240, motorcycle: 22, bus: 14, truck: 36 }, { in: 160, out: 152 }),
  },
  {
    job_id: 'mock-job-bd-zerktouni',
    status: 'done',
    progress: 1,
    error: null,
    result: countOut(96, { car: 70, motorcycle: 18, bus: 3, truck: 5 }, { in: 50, out: 46 }),
  },
  {
    job_id: 'mock-job-autoroute-a1',
    status: 'failed',
    progress: 0.4,
    error: 'Vidéo illisible : codec non supporté',
    result: null,
  },
  // Jeu « complet » (F04) : mêmes chiffres que `mock-job-carrefour-maarif` (jeu « actuel »,
  // CountOut seul) mais avec tous les champs optionnels — sélecteur de dev sur /resultats.
  {
    job_id: 'mock-job-complet-demo',
    status: 'done',
    progress: 1,
    error: null,
    result: MOCK_RESULT_COMPLET,
  },
]

/** Métadonnées de présentation (nom de fichier, seuil, date) des jobs de démonstration
 * ci-dessus : ce ne sont pas des champs de `JobOut`, voir `src/lib/job-meta.ts`. */
export const MOCK_JOB_META: Record<string, { fileName: string; confidence: number; createdAt: string }> = {
  'mock-job-rond-point-hassan2': { fileName: 'rond_point_hassan2.mp4', confidence: 0.4, createdAt: '2026-10-20T09:12:00Z' },
  'mock-job-carrefour-maarif': { fileName: 'carrefour_maarif.mp4', confidence: 0.4, createdAt: '2026-10-27T14:05:00Z' },
  'mock-job-i495-48th': { fileName: 'i495_48th.mp4', confidence: 0.4, createdAt: '2026-10-18T08:30:00Z' },
  'mock-job-bd-zerktouni': { fileName: 'bd_zerktouni.mp4', confidence: 0.4, createdAt: '2026-10-26T11:40:00Z' },
  'mock-job-complet-demo': { fileName: 'carrefour_maarif.mp4', confidence: 0.4, createdAt: '2026-10-27T14:05:00Z' },
}

/** Le job le plus récent à l'état `done`, utilisé par le lien « Résultats » de la barre latérale. */
export function latestCompletedMockJob(): JobOut | undefined {
  return MOCK_JOBS.find((job) => job.status === 'done')
}
