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
  active: boolean
}

/**
 * Champs qui n'existent pas dans `UserOut` (pas de « nom complet » dans l'API) mais
 * proposés dans `docs/integration-front.md` : nom affiché, dates. Tous optionnels — un
 * champ absent est affiché « — », jamais inventé. `name` n'est jamais envoyé à l'API.
 */
export interface UserOutExtras {
  name?: string
  created_at?: string
  last_login_at?: string
  analyses_count?: number
}

export type ReindexStep = 'extraction' | 'chunking' | 'encoding' | 'indexing'

/** `GET /v1/rag/status` : `corpus_admin.status()` + `quality: corpus_admin.quality()` (Mehdi). */
export interface RagStatusOut {
  state: 'idle' | 'running'
  processed?: number
  total?: number
  step?: ReindexStep | null
  /** Erreur de la dernière réindexation (tâche de fond). */
  error?: string | null
  corpus_version?: string | null
  last_indexed_at?: string | null
  quality?: {
    recall_at_5?: number | null
    mrr?: number | null
    faithfulness?: number | null
    relevancy?: number | null
    abstention_threshold?: number | null
  }
}

export type UserOutWithExtras = UserOut & UserOutExtras

export type DocumentStatus = 'indexe' | 'en_cours' | 'erreur' | 'a_indexer'

/**
 * Corpus RAG (admin) : aucune route n'existe encore (Mehdi), voir
 * `docs/integration-front.md`. Format proposé pour `GET /v1/rag/documents`.
 */
export interface RagDocumentOut {
  id: string
  title: string
  source: string
  passages: number | null
  added_at: string
  status: DocumentStatus
}

export type ServiceState = 'ok' | 'degrade' | 'ko' | 'inconnu'

export interface ServiceStatusOut {
  id: string
  name: string
  state: ServiceState
  detail: string | null
  checked_at: string | null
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

/**
 * Champs qui n'existent pas encore dans `RagAskOut` (contrat Mehdi) mais proposés dans
 * `docs/integration-front.md` : statistiques de recherche affichées sur la ligne
 * « n passages → reranker → m gardés · k cités » de la maquette, et un lien source par
 * document. Tous optionnels — absents, la ligne d'infos se limite à « n sources citées ».
 */
export interface RagAskOutExtras {
  retrieved?: number
  kept?: number
  cited?: number
}

export interface SourceOutExtras {
  source_url?: string
  passage?: number
}

export type RagAskOutWithExtras = RagAskOut & RagAskOutExtras
export type SourceOutWithExtras = SourceOut & SourceOutExtras

/** `POST /v1/rag/transcribe` (réel) : multipart `{file}` → `{text, language}`. */
export interface RagTranscribeOut {
  text: string
  language?: string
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
