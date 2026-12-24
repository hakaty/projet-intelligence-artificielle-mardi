import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Check, FileClock, Image, RotateCcw, ScanLine, Save } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCountVideo } from '@/api/analyse'
import { setJobLineReversed, useJob } from '@/api/jobs'
import { AnalyseSteps } from '@/components/analyse/analyse-steps'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { RoadScene } from '@/components/ui/road-scene'
import { getLastCountSettings, setLastCountSettings } from '@/lib/analyse-session'
import { toPixelLine } from '@/lib/counting-line'
import { getJobMeta, setJobMeta } from '@/lib/job-meta'

const PIPELINE_STEPS = [
  { title: 'Décodage de la vidéo', detail: 'Lecture du fichier et extraction des images.' },
  { title: 'Analyse image par image', detail: 'Détection YOLO26n → suivi ByteTrack → franchissement de la ligne.' },
  { title: 'Encodage de la vidéo annotée', detail: 'H.264, lisible dans le navigateur.' },
  { title: 'Enregistrement des résultats', detail: 'Comptes par classe et par sens, CSV et JSON.' },
]

function stepStateFor(progress: number, index: number): 'done' | 'active' | 'pending' {
  const threshold = (index + 1) / PIPELINE_STEPS.length
  if (progress >= threshold) return 'done'
  if (progress >= index / PIPELINE_STEPS.length) return 'active'
  return 'pending'
}

function useElapsedSeconds(running: boolean): number {
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef(Date.now())

  useEffect(() => {
    if (!running) return
    const interval = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 1000)
    return () => clearInterval(interval)
  }, [running])

  return elapsed
}

export function AnalyseJobPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const countVideo = useCountVideo()
  const { data: job } = useJob(jobId, true)
  const isActive = job?.status === 'pending' || job?.status === 'running'
  const elapsed = useElapsedSeconds(isActive)

  useEffect(() => {
    if (job?.status === 'done' && jobId) {
      navigate(`/resultats/${jobId}`, { replace: true })
    }
  }, [job?.status, jobId, navigate])

  async function handleRetry() {
    const settings = getLastCountSettings()
    if (!settings) {
      navigate('/analyse')
      return
    }
    const pixelLine = toPixelLine(settings.line, settings.videoWidth, settings.videoHeight, settings.reversed)
    const newJob = await countVideo.mutateAsync({
      file: settings.file,
      line: pixelLine,
      confidence: settings.confidence,
    })
    setLastCountSettings(settings)
    setJobLineReversed(queryClient, newJob.job_id, settings.reversed)
    const previousMeta = jobId ? getJobMeta(jobId) : undefined
    setJobMeta(newJob.job_id, {
      fileName: previousMeta?.fileName ?? settings.file.name,
      confidence: settings.confidence,
      createdAt: new Date().toISOString(),
      modelVersion: previousMeta?.modelVersion ?? 'YOLO26n',
    })
    navigate(`/analyse/${newJob.job_id}`, { replace: true })
  }

  const progressPercent = Math.round((job?.progress ?? 0) * 100)
  const isFailed = job?.status === 'failed'

  return (
    <>
      <PageHeader
        breadcrumb="Analyse / Étape 3 sur 3"
        title={
          <span className="flex items-center gap-4">
            <span>{isFailed ? 'Comptage interrompu' : 'Comptage en cours'}</span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: isFailed ? 'color-mix(in srgb, var(--ko) 14%, transparent)' : 'color-mix(in srgb, var(--run) 14%, transparent)',
                color: isFailed ? 'var(--ko)' : 'var(--run)',
              }}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              {isFailed ? 'Échec' : 'En cours'}
            </span>
          </span>
        }
        actions={<AnalyseSteps current={3} />}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section aria-label="Avancement" className="flex flex-col gap-8 rounded-card border border-ln bg-s1 p-8 shadow-sm">
          {isFailed ? (
            <div
              role="alert"
              className="flex gap-4 rounded-control border p-5"
              style={{ borderColor: 'var(--ko)', backgroundColor: 'color-mix(in srgb, var(--ko) 14%, transparent)' }}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-ko text-white">
                <AlertTriangle aria-hidden="true" size={18} />
              </span>
              <div className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold">Le comptage s'est arrêté à {progressPercent} %</span>
                <span className="text-[13px] leading-5 text-mut">{job?.error ?? 'Erreur inconnue.'}</span>
                <span className="flex gap-2 pt-3">
                  <Button size="sm" onClick={() => void handleRetry()} disabled={countVideo.isPending}>
                    <RotateCcw aria-hidden="true" size={16} />
                    Réessayer
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => navigate('/analyse')}>
                    Changer de vidéo
                  </Button>
                </span>
              </div>
            </div>
          ) : (
            <div aria-live="polite" className="flex flex-col gap-4">
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-7xl leading-none font-medium tracking-tight">
                  {progressPercent}
                  <span className="text-4xl text-mut">%</span>
                </span>
                <span className="text-[15px] text-mut">{elapsed}s écoulées</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Avancement du comptage"
                className="h-2.5 overflow-hidden rounded-full bg-s2"
              >
                <div className="h-full rounded-full bg-run transition-[width] duration-300" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
          )}

          <ol className="m-0 flex list-none flex-col p-0">
            {PIPELINE_STEPS.map((step, index) => {
              const state = isFailed && index === 1 ? 'failed' : stepStateFor(job?.progress ?? 0, index)
              return (
                <li key={step.title} className="flex gap-4">
                  <span className="flex flex-col items-center">
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-control font-mono text-[13px] font-semibold ${
                        state === 'done'
                          ? 'bg-ok text-white'
                          : state === 'active'
                            ? 'shadow-[0_0_0_4px_var(--lanes)] bg-lane text-onlane'
                            : state === 'failed'
                              ? 'bg-ko text-white'
                              : 'border border-ls text-mut'
                      }`}
                    >
                      {state === 'done' ? <Check aria-hidden="true" size={14} strokeWidth={3} /> : state === 'failed' ? '!' : index + 1}
                    </span>
                    {index < PIPELINE_STEPS.length - 1 && <span className="min-h-4 w-0.5 flex-1 bg-ln" />}
                  </span>
                  <span className="flex flex-col gap-1 py-1 pb-6">
                    <span className="text-[15px] font-semibold">{step.title}</span>
                    <span className="text-[13px] leading-5 text-mut">{step.detail}</span>
                  </span>
                </li>
              )
            })}
          </ol>

          {!isFailed && (
            <p className="m-0 flex gap-2.5 rounded-control bg-s2 p-3.5 text-[13px] leading-5 text-mut">
              <FileClock aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-ink" />
              Vous pouvez quitter cette page : le job continue sur le serveur, la page affichera les résultats dès
              la fin.
            </p>
          )}
        </section>

        <aside className="flex flex-col overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
          <div className="relative aspect-video overflow-hidden">
            <RoadScene withLane />
            <span className="absolute right-3 bottom-3 rounded-full bg-[#070a10d9] px-2.5 py-1 font-mono text-xs text-white">
              <Image aria-hidden="true" size={12} className="mr-1 inline" />
              aperçu en direct
            </span>
          </div>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 p-6 text-[13px]">
            <dt className="text-mut">Job</dt>
            <dd className="m-0 text-right font-mono">{jobId?.slice(0, 8)}</dd>
            <dt className="text-mut">Modèle</dt>
            <dd className="m-0 text-right font-mono">YOLO26n</dd>
            <dt className="text-mut">Images</dt>
            <dd className="m-0 flex items-center justify-end gap-1 text-right font-mono">
              <ScanLine aria-hidden="true" size={12} />
              {progressPercent}%
            </dd>
          </dl>
          {!isFailed && (
            <div className="px-6 pb-6">
              <p className="m-0 flex items-center gap-2 text-xs text-mut">
                <Save aria-hidden="true" size={14} />
                Enregistrement automatique à la fin du comptage.
              </p>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
