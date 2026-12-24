import { useMutation } from '@tanstack/react-query'
import { api } from './client'
import { registerSimulatedJob } from './mock/jobs-sim'
import { withMockFallback } from './mock/with-fallback'
import type { DetectionOut, JobOut } from './types'

export interface DetectImageInput {
  file: File
  confidence: number
}

const MOCK_DETECTION: DetectionOut = {
  boxes: [
    { label: 'car', confidence: 0.94, x1: 236, y1: 70, x2: 282, y2: 106, track_id: 1 },
    { label: 'bus', confidence: 0.93, x1: 352, y1: 36, x2: 410, y2: 90, track_id: 2 },
    { label: 'truck', confidence: 0.86, x1: 330, y1: 138, x2: 410, y2: 200, track_id: 3 },
    { label: 'motorcycle', confidence: 0.72, x1: 346, y1: 232, x2: 378, y2: 280, track_id: 4 },
  ],
  counts: { car: 1, motorcycle: 1, bus: 1, truck: 1 },
}

/** POST /v1/detect/image : détection synchrone sur une image. */
export async function detectImage({ file, confidence }: DetectImageInput): Promise<DetectionOut> {
  return withMockFallback(
    async () => {
      const form = new FormData()
      form.append('file', file)
      form.append('confidence', String(confidence))
      const { data } = await api.post<DetectionOut>('/v1/detect/image', form)
      return data
    },
    () => MOCK_DETECTION,
  )
}

export interface CountVideoInput {
  file: File
  /** [x1, y1, x2, y2] en pixels entiers de la vidéo d'origine. */
  line: [number, number, number, number]
  confidence: number
}

/** POST /v1/count/video : lance un job de comptage (202, traitement en fond). */
export async function countVideo({ file, line, confidence }: CountVideoInput): Promise<JobOut> {
  return withMockFallback(
    async () => {
      const form = new FormData()
      form.append('file', file)
      form.append('line', JSON.stringify(line))
      form.append('confidence', String(confidence))
      const { data } = await api.post<JobOut>('/v1/count/video', form)
      return data
    },
    () => {
      const jobId = `mock-${crypto.randomUUID()}`
      registerSimulatedJob(jobId, file.name)
      return { job_id: jobId, status: 'pending', progress: 0, result: null, error: null }
    },
  )
}

export function useDetectImage() {
  return useMutation({ mutationFn: detectImage })
}

export function useCountVideo() {
  return useMutation({ mutationFn: countVideo })
}
