import type { CountOut, HealthOut, JobOut, UserOut } from '@/api/types'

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

function countOut(total: number, byClass: Record<string, number>, byDirection: Record<string, number>): CountOut {
  return { total, by_class: byClass, by_direction: byDirection }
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
]

/** Le job le plus récent à l'état `done`, utilisé par le lien « Résultats » de la barre latérale. */
export function latestCompletedMockJob(): JobOut | undefined {
  return MOCK_JOBS.find((job) => job.status === 'done')
}
