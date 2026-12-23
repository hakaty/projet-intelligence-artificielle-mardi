import { useMutation } from '@tanstack/react-query'
import { api } from './client'
import type { DetectionOut, JobOut } from './types'

export interface DetectImageInput {
  file: File
  confidence: number
}

/** POST /v1/detect/image : détection synchrone sur une image. */
export async function detectImage({ file, confidence }: DetectImageInput): Promise<DetectionOut> {
  const form = new FormData()
  form.append('file', file)
  form.append('confidence', String(confidence))
  const { data } = await api.post<DetectionOut>('/v1/detect/image', form)
  return data
}

export interface CountVideoInput {
  file: File
  /** [x1, y1, x2, y2] en pixels entiers de la vidéo d'origine. */
  line: [number, number, number, number]
  confidence: number
}

/** POST /v1/count/video : lance un job de comptage (202, traitement en fond). */
export async function countVideo({ file, line, confidence }: CountVideoInput): Promise<JobOut> {
  const form = new FormData()
  form.append('file', file)
  form.append('line', JSON.stringify(line))
  form.append('confidence', String(confidence))
  const { data } = await api.post<JobOut>('/v1/count/video', form)
  return data
}

export function useDetectImage() {
  return useMutation({ mutationFn: detectImage })
}

export function useCountVideo() {
  return useMutation({ mutationFn: countVideo })
}
