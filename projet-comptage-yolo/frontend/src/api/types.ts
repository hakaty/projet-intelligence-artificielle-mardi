/**
 * Copie fidèle des contrats d'échange de `backend/app/api/schemas.py`.
 * Lecture seule : si un format doit changer, c'est à Malak (Membre 2) de le faire.
 */

export type Role = 'user' | 'admin'

export type JobStatus = 'pending' | 'running' | 'done' | 'failed'

export interface HealthOut {
  status: string
  version: string
}

export interface UserOut {
  id: number
  email: string
  role: Role
}

export interface Token {
  access_token: string
  token_type: string
}

export interface DetectionBox {
  label: string
  confidence: number
  x1: number
  y1: number
  x2: number
  y2: number
  track_id: number | null
}

export interface DetectionOut {
  boxes: DetectionBox[]
  counts: Record<string, number>
}

export interface CountOut {
  total: number
  by_class: Record<string, number>
  by_direction: Record<string, number>
}

/**
 * Champs calculés par `ml/comptage/video.py` (`ResultatComptage`) mais pas encore exposés
 * par `POST /v1/count/video` : proposés à Hajar/Malak dans `docs/integration-front.md`.
 * Tous optionnels — un champ absent est masqué proprement, jamais simulé.
 */
export interface DirectionCounts {
  in: number
  out: number
}

export interface Passage {
  /** Secondes écoulées depuis le début de la vidéo. */
  t_s: number
  /** Classe COCO en anglais (car, motorcycle, bus, truck), comme `by_class`. */
  label: string
  direction: 'in' | 'out'
}

export interface CountOutExtras {
  by_class_direction?: Record<string, DirectionCounts>
  passages?: Passage[]
  duration_s?: number
  annotated_video_url?: string
  speed_kmh?: Record<string, number>
  processing_s?: number
}

export type CountOutWithExtras = CountOut & CountOutExtras

export interface JobOut {
  job_id: string
  status: JobStatus
  progress: number
  result: CountOutWithExtras | null
  error: string | null
}

export type JobKind = 'video' | 'image' | 'camera'

/**
 * Champs qui existent déjà en base (`MediaFile.created_at`, `.kind`,
 * `CountingJob.model_version`…) mais pas dans `JobOut` : proposés à Malak dans
 * `docs/integration-front.md` (section Historique). Tous optionnels — un champ absent
 * est masqué proprement (jamais inventé), sauf dans le mock « complet », signalé.
 */
export interface JobOutExtras {
  created_at?: string
  finished_at?: string
  /** Le fichier est aujourd'hui renommé `job_id` + extension : le nom d'origine n'est pas gardé. */
  original_filename?: string
  kind?: JobKind
  model_version?: string
  confidence?: number
  /** Vidéo supprimée par la purge 24 h ; les chiffres, eux, restent. */
  media_purged?: boolean
}

export type JobOutWithExtras = JobOut & JobOutExtras

export interface JobListOut {
  jobs: JobOut[]
}

export interface RagAskIn {
  question: string
  top_k: number
}

export interface SourceOut {
  document: string
  article: string
  excerpt: string
  score: number | null
}

export interface RagAskOut {
  answer: string
  sources: SourceOut[]
}

export interface CameraOut {
  id: string
  name: string
  location: string | null
}

export interface CameraCaptureIn {
  camera_id: string
  duration_seconds: number
}
