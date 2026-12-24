import { ArrowLeft, Loader2, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCountVideo } from '@/api/analyse'
import { AnalyseSteps } from '@/components/analyse/analyse-steps'
import { CountingLineEditor } from '@/components/analyse/counting-line-editor'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { RoadScene } from '@/components/ui/road-scene'
import { getAnalyseVideo, setLastCountSettings } from '@/lib/analyse-session'
import { defaultCountingLine, toPixelLine, type CountingLine } from '@/lib/counting-line'
import { extractFirstFrame } from '@/lib/video-frame'

const CONFIDENCE_PRESETS = [
  { value: 0.25, label: 'Plus de détections' },
  { value: 0.4, label: 'Recommandé' },
  { value: 0.6, label: 'Plus strict' },
] as const

const CLASS_LEGEND = [
  { key: 'car', label: 'Voiture', varName: '--car' },
  { key: 'moto', label: 'Moto', varName: '--moto' },
  { key: 'bus', label: 'Bus', varName: '--bus' },
  { key: 'truck', label: 'Camion', varName: '--truck' },
] as const

export function AnalyseReglagesPage() {
  const navigate = useNavigate()
  const countVideo = useCountVideo()
  const [session] = useState(() => getAnalyseVideo())
  const [frame, setFrame] = useState<{ dataUrl: string | null; width: number; height: number } | null>(null)
  const [frameError, setFrameError] = useState(false)
  const [line, setLine] = useState<CountingLine>(defaultCountingLine)
  const [confidence, setConfidence] = useState(0.4)

  useEffect(() => {
    if (!session) {
      navigate('/analyse', { state: { noVideoMessage: 'Choisissez une vidéo avant de régler la ligne de comptage.' } })
      return
    }
    extractFirstFrame(session.objectUrl)
      .then((result) => setFrame(result))
      .catch(() => setFrameError(true))
  }, [session, navigate])

  if (!session) return null

  const videoWidth = frame?.width ?? 1280
  const videoHeight = frame?.height ?? 720

  async function handleLaunch() {
    if (!session) return
    const pixelLine = toPixelLine(line, videoWidth, videoHeight)
    setLastCountSettings({ file: session.file, line, confidence, videoWidth, videoHeight })
    const job = await countVideo.mutateAsync({ file: session.file, line: pixelLine, confidence })
    navigate(`/analyse/${job.job_id}`)
  }

  return (
    <>
      <PageHeader
        breadcrumb={`Analyse / Étape 2 sur 3 : ${session.file.name}`}
        title="Ligne et réglages"
        actions={<AnalyseSteps current={2} />}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="Ligne de comptage" className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-4 shadow-sm">
          <div className="relative aspect-video overflow-hidden rounded-control bg-[#070a10]">
            {frame?.dataUrl && !frameError ? (
              <img
                src={frame.dataUrl}
                alt="Première image de la vidéo"
                className="absolute inset-0 size-full object-cover"
              />
            ) : (
              <RoadScene />
            )}
            <CountingLineEditor line={line} onChange={setLine} />
          </div>
          <p className="m-0 text-[13px] leading-5 text-mut">
            Glissez les poignées (souris, doigt ou flèches du clavier, Maj = grand pas) pour ajuster la ligne.
            Placez-la là où les véhicules sont bien séparés, perpendiculaire à la chaussée.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 text-xl font-semibold">Seuil de confiance</h2>
              <span className="font-mono text-xl font-medium">{confidence.toFixed(2)}</span>
            </div>
            <input
              type="range"
              aria-label="Seuil de confiance"
              min={0.1}
              max={0.9}
              step={0.01}
              value={confidence}
              onChange={(event) => setConfidence(Number(event.target.value))}
              className="w-full accent-[var(--lane)]"
            />
            <div role="radiogroup" aria-label="Seuil de confiance (préréglages)" className="grid grid-cols-3 gap-2">
              {CONFIDENCE_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  role="radio"
                  aria-checked={confidence === preset.value}
                  onClick={() => setConfidence(preset.value)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-control border p-2 text-center ${
                    confidence === preset.value ? 'border-lane bg-lanes shadow-[0_0_0_1px_var(--lane)]' : 'border-ln'
                  }`}
                >
                  <span className="font-mono text-[15px] font-semibold">{preset.value.toFixed(2)}</span>
                  <span className="text-xs text-mut">{preset.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 text-xl font-semibold">Classes comptées</h2>
              <span className="text-[13px] text-mut">4 sur 4</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CLASS_LEGEND.map((item) => (
                <span
                  key={item.key}
                  className="flex min-h-11 items-center gap-2.5 rounded-control px-3.5 text-[13px] font-semibold"
                  style={{
                    border: `1px solid var(${item.varName})`,
                    backgroundColor: `color-mix(in srgb, var(${item.varName}) 16%, transparent)`,
                  }}
                >
                  <span className="size-2.5 rounded-xs" style={{ backgroundColor: `var(${item.varName})` }} />
                  {item.label}
                </span>
              ))}
            </div>
          </section>
        </aside>
      </div>

      <div className="sticky bottom-4 mt-auto flex items-center justify-between gap-4 rounded-card border border-ln bg-s1 p-3 shadow-md">
        <Button variant="secondary" onClick={() => navigate('/analyse')}>
          <ArrowLeft aria-hidden="true" size={18} />
          Retour
        </Button>
        <span className="flex items-center gap-4">
          <span className="text-[13px] text-mut">≈ 45 s de traitement estimé</span>
          <Button onClick={() => void handleLaunch()} disabled={countVideo.isPending}>
            {countVideo.isPending ? (
              <Loader2 aria-hidden="true" size={16} className="animate-spin" />
            ) : (
              <Play aria-hidden="true" size={16} />
            )}
            Lancer le comptage
          </Button>
        </span>
      </div>
      {countVideo.isError && (
        <p role="alert" className="text-[13px] text-ko">
          Le lancement du comptage a échoué. Réessayez dans un instant.
        </p>
      )}
    </>
  )
}
