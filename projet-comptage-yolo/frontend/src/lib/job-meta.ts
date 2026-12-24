/**
 * Métadonnées de présentation connues du front au moment où il lance un job
 * (nom du fichier, seuil, date, modèle) : rien de tout ça ne vient de `JobOut`
 * (voir `docs/integration-front.md`), donc on les garde ici, par job_id, en mémoire.
 * Un job inconnu (ouvert après rechargement, ou plus ancien que la session) n'a pas
 * d'entrée : l'écran Résultats masque alors proprement ce qu'il ne connaît pas.
 */
export interface JobMeta {
  fileName: string
  confidence: number
  createdAt: string
  modelVersion: string
}

const store = new Map<string, JobMeta>()

export function setJobMeta(jobId: string, meta: JobMeta): void {
  store.set(jobId, meta)
}

export function getJobMeta(jobId: string): JobMeta | undefined {
  return store.get(jobId)
}
