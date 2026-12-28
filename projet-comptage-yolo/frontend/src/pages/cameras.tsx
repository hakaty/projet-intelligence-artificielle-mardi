import { AlertTriangle, ArrowRight, Loader2, Plus, Search, Video } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCameraRecord, useCameras } from '@/api/cameras'
import { apiErrorMessage, isServiceUnavailable } from '@/api/client'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { RoadScene } from '@/components/ui/road-scene'
import { setJobMeta } from '@/lib/job-meta'

const DURATIONS = [10, 20, 30] as const
const CONFIDENCE_CAMERA = 0.25 // seuil fixé côté serveur (ml/params.yaml), voir POST /v1/cameras/{id}/record

export function CamerasPage() {
  const { data: cameras, isLoading, isError, error, refetch } = useCameras()
  const camerasUnavailable = isServiceUnavailable(error)
  const record = useCameraRecord()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(20)

  const filtered = useMemo(() => {
    if (!cameras) return []
    const query = search.trim().toLowerCase()
    if (!query) return cameras
    return cameras.filter(
      (camera) =>
        camera.name.toLowerCase().includes(query) || camera.location?.toLowerCase().includes(query),
    )
  }, [cameras, search])

  const selected = cameras?.find((camera) => camera.id === selectedId) ?? filtered[0] ?? null

  async function handleRecord() {
    if (!selected) return
    try {
      const job = await record.mutateAsync({ cameraId: selected.id, durationSeconds: duration, cameraName: selected.name })
      setJobMeta(job.job_id, {
        fileName: `${selected.name} (${duration} s)`,
        confidence: CONFIDENCE_CAMERA,
        createdAt: new Date().toISOString(),
        modelVersion: 'YOLO26n',
      })
      navigate(`/resultats/${job.job_id}`)
    } catch {
      // déjà exposé via record.isError / record.error (voir le message sous le bouton)
    }
  }

  return (
    <>
      <PageHeader breadcrumb="Analyse / Caméras de trafic publiques" title="Caméras en direct" />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label="Liste des caméras" className="flex flex-col gap-4">
          <label className="flex min-h-11 max-w-xs items-center gap-2 rounded-control border border-ls bg-s1 px-3.5 text-mut">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              aria-label="Rechercher une caméra"
              placeholder="Route, ville…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
            />
          </label>

          {isLoading && <p className="text-[13px] text-mut">Chargement des caméras…</p>}

          {isError && camerasUnavailable && (
            <EmptyState
              icon={AlertTriangle}
              title="Service de caméras 511NY indisponible"
              description="Le service de caméras 511NY est momentanément indisponible. Vous pouvez analyser une vidéo ou une image."
              action={
                <Button onClick={() => navigate('/analyse')}>
                  <Plus aria-hidden="true" size={18} />
                  Nouvelle analyse
                </Button>
              }
            />
          )}

          {isError && !camerasUnavailable && (
            <EmptyState
              icon={AlertTriangle}
              title="Caméras indisponibles"
              description="Impossible de récupérer la liste 511NY pour le moment."
              action={
                <Button variant="secondary" onClick={() => void refetch()}>
                  Réessayer
                </Button>
              }
            />
          )}

          {!isLoading && !isError && filtered.length === 0 && (
            <EmptyState icon={Video} title="Aucune caméra" description="Essayez une autre recherche." />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((camera) => {
              const isSelected = selected?.id === camera.id
              return (
                <button
                  key={camera.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(camera.id)}
                  className={`flex flex-col overflow-hidden rounded-card border bg-s1 text-left ${
                    isSelected ? 'border-lane shadow-md' : 'border-ln shadow-sm'
                  }`}
                >
                  <span className="relative block h-28 overflow-hidden">
                    <RoadScene />
                    <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full bg-[#070a10d9] px-2 py-0.5 text-[11px] font-semibold text-[#34d399]">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                      En service
                    </span>
                  </span>
                  <span className="flex flex-col gap-0.5 p-3.5">
                    <span className="text-[15px] font-semibold">{camera.name}</span>
                    <span className="text-[13px] text-mut">{camera.location}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="m-0 text-xs text-mut">
            Données : 511NY (NYSDOT) ou, sans clé, flux publics Caltrans (Californie). L'API est appelée
            uniquement par le serveur, 10 appels par minute au plus ; aucune clé n'est envoyée au navigateur.
          </p>
        </section>

        <aside
          aria-label="Caméra sélectionnée"
          className="sticky top-8 flex flex-col overflow-hidden rounded-card border border-ln bg-s1 shadow-md"
        >
          {selected ? (
            <>
              <div className="relative h-50 overflow-hidden">
                <RoadScene />
                <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-[#070a10d9] px-2.5 py-1 text-xs font-semibold tracking-wide text-[#f87171]">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                  EN DIRECT
                </span>
              </div>
              <div className="flex flex-col gap-4 p-6">
                <div className="flex flex-col gap-1">
                  <h2 className="m-0 text-xl font-semibold">{selected.name}</h2>
                  <span className="text-[13px] text-mut">{selected.location}</span>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold">Durée de l'extrait</span>
                  <div role="radiogroup" aria-label="Durée" className="grid grid-cols-3 gap-1 rounded-full bg-s2 p-1">
                    {DURATIONS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={duration === value}
                        onClick={() => setDuration(value)}
                        className={`min-h-10 rounded-full px-4 text-[13px] font-semibold ${
                          duration === value ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
                        }`}
                      >
                        {value} s
                      </button>
                    ))}
                  </div>
                </div>
                <p className="m-0 text-[13px] leading-5 text-mut">
                  L'extrait est analysé comme une vidéo : ligne horizontale au milieu de la route, comptage
                  par sens.
                </p>

                <Button onClick={() => void handleRecord()} disabled={record.isPending} className="justify-center">
                  {record.isPending ? (
                    <Loader2 aria-hidden="true" size={18} className="animate-spin" />
                  ) : (
                    <Video aria-hidden="true" size={18} />
                  )}
                  Enregistrer {duration} s et compter
                  <ArrowRight aria-hidden="true" size={16} />
                </Button>
                {record.isError && (
                  <p role="alert" className="text-[13px] text-ko">
                    {apiErrorMessage(record.error) ?? "L'enregistrement a échoué. Réessayez dans un instant."}
                  </p>
                )}
              </div>
            </>
          ) : (
            <EmptyState icon={Video} title="Choisissez une caméra" description="Sélectionnez une caméra dans la liste." />
          )}
        </aside>
      </div>
    </>
  )
}
