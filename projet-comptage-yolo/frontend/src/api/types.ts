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

export interface JobOut {
  job_id: string
  status: JobStatus
  progress: number
  result: CountOut | null
  error: string | null
}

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
