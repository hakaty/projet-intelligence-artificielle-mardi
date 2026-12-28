import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'
import { registerSimulatedJob } from './mock/jobs-sim'
import { withMockFallback } from './mock/with-fallback'
import type { CameraCaptureIn, CameraOut, DetectionOut, JobOut } from './types'

/** Reprend `docs/maquette/sources/Cameras.dc.html` : caméras 511NY de démonstration. */
const MOCK_CAMERAS: CameraOut[] = [
  { id: 'cam-511ny-495-48th', name: 'I-495 @ 48th St', location: 'Queens, NY' },
  { id: 'cam-511ny-25a-main', name: 'NY-25A @ Main St', location: 'Nassau, NY' },
]

const MOCK_CAPTURE_DETECTION: DetectionOut = {
  boxes: [
    { label: 'car', confidence: 0.88, x1: 236, y1: 70, x2: 282, y2: 106, track_id: 1 },
    { label: 'truck', confidence: 0.81, x1: 330, y1: 138, x2: 410, y2: 200, track_id: 2 },
  ],
  counts: { car: 1, motorcycle: 0, bus: 0, truck: 1 },
}

/** GET /v1/cameras : contrat Membre 4 (503 tant que le module n'est pas livré). */
export async function fetchCameras(): Promise<CameraOut[]> {
  return withMockFallback(
    async () => (await api.get<CameraOut[]>('/v1/cameras')).data,
    () => MOCK_CAMERAS,
  )
}

/** POST /v1/cameras/{id}/capture : capture courte + détection synchrone. */
export async function captureCamera(cameraId: string, durationSeconds: number): Promise<DetectionOut> {
  return withMockFallback(
    async () => {
      const payload: CameraCaptureIn = { camera_id: cameraId, duration_seconds: durationSeconds }
      const { data } = await api.post<DetectionOut>(`/v1/cameras/${cameraId}/capture`, payload)
      return data
    },
    () => MOCK_CAPTURE_DETECTION,
  )
}

/** POST /v1/cameras/{id}/record : enregistre un extrait et l'analyse comme une vidéo (202, job en fond). */
export async function recordCamera(
  cameraId: string,
  durationSeconds: number,
  cameraName: string,
): Promise<JobOut> {
  return withMockFallback(
    async () => {
      const { data } = await api.post<JobOut>(`/v1/cameras/${cameraId}/record`, { duration_seconds: durationSeconds })
      return data
    },
    () => {
      const jobId = `mock-${crypto.randomUUID()}`
      registerSimulatedJob(jobId, `${cameraName} (${durationSeconds} s)`)
      return { job_id: jobId, status: 'pending', progress: 0, result: null, error: null }
    },
  )
}

export function useCameras() {
  return useQuery({ queryKey: ['cameras'], queryFn: fetchCameras })
}

export function useCameraCapture() {
  return useMutation({
    mutationFn: ({ cameraId, durationSeconds }: { cameraId: string; durationSeconds: number }) =>
      captureCamera(cameraId, durationSeconds),
  })
}

export function useCameraRecord() {
  return useMutation({
    mutationFn: ({ cameraId, durationSeconds, cameraName }: { cameraId: string; durationSeconds: number; cameraName: string }) =>
      recordCamera(cameraId, durationSeconds, cameraName),
  })
}
