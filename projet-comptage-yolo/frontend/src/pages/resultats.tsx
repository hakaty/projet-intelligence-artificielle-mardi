import { Download, FileJson, MessageSquare, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { parseJobExtras } from '@/api/job-extras'
import { parseResultExtras } from '@/api/result-extras'
import { useJob, useJobLineReversed } from '@/api/jobs'
import { mocksForced } from '@/api/mock'
import { AnimatedNumber } from '@/components/resultats/animated-number'
import { ClassDistributionChart } from '@/components/resultats/class-distribution-chart'
import { PassagesChart } from '@/components/resultats/passages-chart'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { RoadScene } from '@/components/ui/road-scene'
import { Sep } from '@/components/ui/sep'
import { buildAssistantSuggestions } from '@/lib/assistant-suggestions'
import { classColorVar, classLabel, toVehicleClass } from '@/lib/classes'
import { baseExportName, downloadBlob, downloadText } from '@/lib/download'
import { resolveJobDisplayMeta } from '@/lib/job-display-meta'
import { buildResultCsv } from '@/lib/result-csv'
import { percentOf } from '@/lib/result-math'
import { useAnnotatedVideo } from '@/lib/use-annotated-video'

type DirectionFilter = 'both' | 'in' | 'out'

function formatDate(iso: string | null): string | null {
  if (!iso) return null
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

function formatDuration(seconds: number): string {
  const total = Math.round(seconds)
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return minutes > 0 ? `${minutes} min ${rest}s` : `${rest} s`
}

export function ResultatsPage() {
  const { jobId } = useParams<{ jobId: string }>()
  const navigate = useNavigate()
  const { data: job, isError } = useJob(jobId)
  const reversed = useJobLineReversed(jobId)
  const [direction, setDirection] = useState<DirectionFilter>('both')

  useEffect(() => {
    if (job && job.status !== 'done' && jobId) {
      navigate(`/analyse/${jobId}`, { replace: true })
    }
  }, [job, jobId, navigate])

  const extras = useMemo(() => (job?.result ? parseResultExtras(job.result) : {}), [job?.result])
  const jobExtras = useMemo(() => (job ? parseJobExtras(job) : {}), [job])
  const meta = useMemo(() => (jobId ? resolveJobDisplayMeta(jobId, jobExtras) : null), [jobId, jobExtras])
  const video = useAnnotatedVideo(extras.annotated_video_url)

  if (isError || (job?.status === 'done' && !job.result)) {
    return (
      <>
        <PageHeader breadcrumb="Résultats" title="Résultat introuvable" />
        <EmptyState
          title="Ce résultat n'existe pas ou n'est plus disponible"
          description="Le job a peut-être expiré, ou le lien est incorrect."
          action={
            <Button onClick={() => navigate('/analyse')}>
              <Plus aria-hidden="true" size={18} />
              Nouvelle analyse
            </Button>
          }
        />
      </>
    )
  }

  if (!job || job.status !== 'done' || !job.result || !meta) return null

  const result = job.result
  const hasDirectionDetail = !!extras.by_class_direction
  // Les flèches suivent « Inverser les sens » (F04) : in = sens_1, toujours ↓ sauf si inversé.
  const inArrow = reversed ? '↑' : '↓'
  const outArrow = reversed ? '↓' : '↑'

  const classEntries = Object.entries(result.by_class)
  const sensPercent = percentOf(result.by_direction.in, result.total)

  function valueFor(apiClass: string): number {
    if (direction === 'both' || !hasDirectionDetail) return result.by_class[apiClass]
    return extras.by_class_direction?.[apiClass]?.[direction] ?? 0
  }

  function handleExportJson() {
    downloadText(`${baseExportName(meta!.fileName)}.json`, JSON.stringify(result, null, 2), 'application/json')
  }

  function handleExportCsv() {
    downloadText(`${baseExportName(meta!.fileName)}.csv`, buildResultCsv(result), 'text/csv')
  }

  const assistantContextSummary = `${result.total} véhicule${result.total > 1 ? 's' : ''} comptés, dont ${result.by_direction.in} dans le sens 1`
  const assistantSuggestions = buildAssistantSuggestions(result.by_class)

  return (
    <>
      {mocksForced() && (
        <div className="flex items-center gap-3 rounded-control border border-ln bg-s2 px-4 py-2 text-[13px]">
          <span className="font-semibold">Dev — comparer les mocks :</span>
          <Link to="/resultats/mock-job-complet-demo" className="underline">
            complet
          </Link>
          <Link to="/resultats/mock-job-carrefour-maarif" className="underline">
            actuel
          </Link>
        </div>
      )}

      <PageHeader
        breadcrumb={`Résultats / Vidéo · job ${jobId?.slice(0, 8)}${formatDate(meta.createdAt) ? ` · ${formatDate(meta.createdAt)}` : ''} · YOLO26n${meta.confidence !== null ? ` · seuil ${meta.confidence.toFixed(2)}` : ''}`}
        title={
          <span className="flex items-center gap-4">
            <span className="font-mono">{meta.fileName}</span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: 'color-mix(in srgb, var(--ok) 10%, transparent)', color: 'var(--ok)' }}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              Terminé{extras.processing_s ? ` en ${formatDuration(extras.processing_s)}` : ''}
            </span>
          </span>
        }
        actions={
          <>
            <Link
              to="/analyse"
              className="flex min-h-11 items-center gap-2 rounded-control px-4 text-[13px] font-semibold text-ink no-underline hover:bg-s2"
            >
              <Plus aria-hidden="true" size={16} />
              Nouvelle analyse
            </Link>
            <Button variant="secondary" size="sm" onClick={handleExportJson}>
              <FileJson aria-hidden="true" size={16} />
              JSON
            </Button>
            <Button size="sm" onClick={handleExportCsv}>
              <Download aria-hidden="true" size={16} />
              Exporter CSV
            </Button>
          </>
        }
      />

      <div className="flex items-center justify-between gap-4">
        {hasDirectionDetail ? (
          <div role="radiogroup" aria-label="Sens affiché" className="inline-flex gap-1 rounded-full bg-s2 p-1">
            {(
              [
                ['both', 'Les deux sens'],
                ['in', `${inArrow} Sens 1`],
                ['out', `${outArrow} Sens 2`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={direction === value}
                onClick={() => setDirection(value)}
                className={`min-h-10 rounded-full px-4 text-[13px] font-semibold ${
                  direction === value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[13px] font-semibold text-mut">Les deux sens</span>
        )}
        <span className="text-[13px] text-mut">
          Sens 1 = {reversed ? 'vers le haut' : 'vers le bas'} de l'image
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3" style={{ gridTemplateRows: 'auto auto' }}>
        <div className="row-span-2 flex flex-col justify-between gap-6 rounded-card border border-ln bg-s1 p-7 shadow-sm">
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <span aria-hidden="true" className="size-2.5 rounded-xs bg-lane" />
            Total des véhicules
          </span>
          <span className="font-mono text-8xl leading-none font-medium tracking-tight">
            <AnimatedNumber value={result.total} />
          </span>
          <div className="flex flex-col gap-2">
            <div className="flex h-2 overflow-hidden rounded-full bg-s2">
              <span className="bg-ink" style={{ width: `${sensPercent}%` }} />
              <span className="bg-ls" style={{ width: `${100 - sensPercent}%` }} />
            </div>
            <div className="flex justify-between text-[13px] text-mut">
              <span>
                {inArrow} Sens 1
                <Sep />
                <span className="font-mono text-ink">{result.by_direction.in}</span>
              </span>
              <span>
                {outArrow} Sens 2
                <Sep />
                <span className="font-mono text-ink">{result.by_direction.out}</span>
              </span>
            </div>
          </div>
        </div>

        {classEntries.map(([apiClass, total]) => {
          const vehicleClass = toVehicleClass(apiClass)
          const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
          const percent = percentOf(total, result.total)
          const detail = extras.by_class_direction?.[apiClass]
          return (
            <div key={apiClass} className="flex flex-col gap-2 rounded-card border border-ln bg-s1 p-5 shadow-sm">
              <span className="flex items-center justify-between text-[13px] font-semibold">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-xs" style={{ backgroundColor: `var(${colorVar})` }} />
                  {classLabel(apiClass)}
                </span>
                <span className="font-mono text-xs font-normal text-mut">{percent} %</span>
              </span>
              <span className="font-mono text-4xl leading-none font-medium tracking-tight">{valueFor(apiClass)}</span>
              {detail && (
                <span className="text-xs text-mut">
                  {inArrow} <span className="font-mono">{detail.in}</span>
                  <Sep />
                  {outArrow} <span className="font-mono">{detail.out}</span>
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section aria-label="Vidéo annotée" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
          {video.status === 'ready' ? (
            <div className="flex flex-col gap-0">
              <video controls className="aspect-video w-full bg-black" src={video.blobUrl} />
              <div className="flex justify-end p-3">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    video.blob
                      ? downloadBlob(`${baseExportName(meta!.fileName)}_annotee.mp4`, video.blob)
                      : window.open(video.blobUrl, '_blank', 'noopener')
                  }
                >
                  <Download aria-hidden="true" size={16} />
                  Télécharger la vidéo annotée
                </Button>
              </div>
            </div>
          ) : (
            <div className="relative flex aspect-video flex-col items-center justify-center gap-2 bg-[#070a10] text-white/70">
              <RoadScene withLane />
              <span className="relative z-10 rounded-full bg-[#070a10d9] px-3 py-1 text-[13px]">
                {video.status === 'loading' ? 'Chargement de la vidéo annotée…' : 'Vidéo annotée bientôt disponible'}
              </span>
            </div>
          )}
        </section>

        <section
          aria-label={extras.passages ? 'Passages dans le temps' : 'Répartition par classe'}
          className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm"
        >
          <h2 className="m-0 text-xl font-semibold">
            {extras.passages ? 'Passages par tranche de 10 s' : 'Répartition par classe'}
          </h2>
          {extras.passages ? (
            <PassagesChart passages={extras.passages} />
          ) : (
            <ClassDistributionChart byClass={result.by_class} />
          )}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold">Interroger l'assistant sur ces résultats</span>
            {assistantSuggestions.map((suggestion) => (
              <Link
                key={suggestion.question}
                to="/assistant"
                state={{
                  prefill: suggestion.question,
                  context: { fileName: meta.fileName, summary: assistantContextSummary },
                }}
                className="flex items-center gap-3 rounded-control border border-ln p-3.5 text-ink no-underline hover:bg-s2"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-lanes text-lanek">
                  <MessageSquare aria-hidden="true" size={18} />
                </span>
                <span className="flex flex-col">
                  <span className="text-[13px] font-semibold">{suggestion.label}</span>
                  <span className="text-xs text-mut">{suggestion.question}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {extras.speed_kmh && (
        <section
          aria-label="Vitesse estimée"
          className="grid items-center gap-8 rounded-card border border-ln bg-s1 p-6 shadow-sm lg:grid-cols-[1fr_1.6fr]"
        >
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-2">
              <h2 className="m-0 text-xl font-semibold">Vitesse estimée</h2>
              <span className="rounded-full bg-s2 px-2 py-0.5 text-[11px] font-semibold text-mut">extension</span>
            </span>
            <span className="text-[13px] text-mut">Médiane par classe.</span>
          </div>
          <div className="flex flex-col gap-3">
            {Object.entries(extras.speed_kmh).map(([apiClass, kmh]) => {
              const vehicleClass = toVehicleClass(apiClass)
              const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
              const max = Math.max(...Object.values(extras.speed_kmh ?? {}))
              return (
                <div key={apiClass} className="grid grid-cols-[96px_1fr_88px] items-center gap-3 text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-xs" style={{ backgroundColor: `var(${colorVar})` }} />
                    {classLabel(apiClass)}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-s2">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(kmh / max) * 100}%`, backgroundColor: `var(${colorVar})` }}
                    />
                  </span>
                  <span className="text-right font-mono">≈ {Math.round(kmh)} km/h</span>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </>
  )
}
