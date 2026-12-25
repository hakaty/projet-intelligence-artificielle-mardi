import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowRight, Camera, CloudUpload, Eye, Lightbulb, ShieldCheck, Upload, Video } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDetectImage } from '@/api/analyse'
import { setImageResult } from '@/api/image-result-cache'
import { AnalyseSteps } from '@/components/analyse/analyse-steps'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { RoadScene } from '@/components/ui/road-scene'
import { Sep } from '@/components/ui/sep'
import { setAnalyseVideo } from '@/lib/analyse-session'
import { withMidDots } from '@/lib/text'
import {
  detectMediaKind,
  formatFileSize,
  readVideoDuration,
  validateFileTypeAndSize,
  validateVideoDuration,
  type MediaValidationError,
} from '@/lib/media-validation'

interface RecentFile {
  id: string
  name: string
  meta: string
}

/** Reprend `docs/maquette/sources/Main.dc.html` : 3 derniers fichiers de l'historique. */
const RECENT_FILES: RecentFile[] = [
  { id: 'carrefour_maarif', name: 'carrefour_maarif.mp4', meta: '1:34 · 38 Mo · hier' },
  { id: 'bd_zerktouni', name: 'bd_zerktouni.mp4', meta: '0:58 · 22 Mo · 26/10' },
  { id: 'route_nuit', name: 'route_nuit.mp4', meta: '1:12 · 29 Mo · 24/10' },
]

const TIPS = [
  { icon: Video, title: 'Caméra fixe', body: 'Ni zoom ni mouvement pendant la vidéo.' },
  { icon: Eye, title: 'Vue en plongée', body: 'Chaussée entière visible, véhicules séparés.' },
  { icon: Lightbulb, title: 'Bonne lumière', body: 'La nuit et la pluie réduisent la précision.' },
]

function makeRecentFilePlaceholder(recent: RecentFile): File {
  return new File([new Blob(['démonstration'])], recent.name, { type: 'video/mp4' })
}

export function AnalysePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const detectImage = useDetectImage()
  const [tab, setTab] = useState<'fichier' | 'camera'>('fichier')
  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<'video' | 'image' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [checkingDuration, setCheckingDuration] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const redirectMessage = (location.state as { noVideoMessage?: string } | null)?.noVideoMessage

  const acceptFile = useCallback(async (candidate: File) => {
    setError(null)
    const typeError: MediaValidationError | null = validateFileTypeAndSize(candidate)
    if (typeError) {
      setError(typeError.message)
      setFile(null)
      setKind(null)
      return
    }

    const mediaKind = detectMediaKind(candidate)
    if (mediaKind === 'video') {
      setCheckingDuration(true)
      try {
        const duration = await readVideoDuration(candidate)
        const durationError = validateVideoDuration(duration)
        if (durationError) {
          setError(durationError.message)
          setFile(null)
          setKind(null)
          return
        }
      } catch {
        setError('Vidéo illisible : codec non supporté ou fichier corrompu.')
        setFile(null)
        setKind(null)
        return
      } finally {
        setCheckingDuration(false)
      }
    }

    setFile(candidate)
    setKind(mediaKind)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    multiple: false,
    accept: { 'video/mp4': ['.mp4'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] },
    onDrop: (accepted, rejected) => {
      if (rejected.length > 0) {
        setError('Formats acceptés : vidéo MP4, image JPG ou PNG.')
        return
      }
      const candidate = accepted[0]
      if (candidate) void acceptFile(candidate)
    },
  })

  function handleRecentClick(recent: RecentFile) {
    void acceptFile(makeRecentFilePlaceholder(recent))
  }

  async function handleContinue() {
    if (!file) return
    if (kind === 'image') {
      const confidence = 0.5
      const result = await detectImage.mutateAsync({ file, confidence })
      const id = crypto.randomUUID()
      setImageResult(queryClient, id, { result, imageUrl: URL.createObjectURL(file), confidence, fileName: file.name })
      navigate(`/resultats/image/${id}`)
      return
    }
    setAnalyseVideo(file)
    navigate('/analyse/reglages')
  }

  const canContinue = !!file && !checkingDuration && !detectImage.isPending

  return (
    <>
      <PageHeader
        breadcrumb="Analyse / Étape 1 sur 3 : choisir le média"
        title="Nouvelle analyse"
        actions={<AnalyseSteps current={1} />}
      />

      {redirectMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-control px-4 py-3 text-[13px] text-ko"
          style={{ backgroundColor: 'color-mix(in srgb, var(--ko) 10%, transparent)' }}
        >
          <AlertTriangle aria-hidden="true" size={18} className="shrink-0" />
          {redirectMessage}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Choisir un média" className="flex flex-col gap-6 rounded-card border border-ln bg-s1 p-6 shadow-sm">
          <div role="tablist" aria-label="Source" className="inline-flex w-fit gap-1 self-start rounded-full bg-s2 p-1">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'fichier'}
              onClick={() => setTab('fichier')}
              className={`flex min-h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold ${
                tab === 'fichier' ? 'bg-s1 text-ink shadow-sm' : 'bg-transparent text-mut'
              }`}
            >
              <Upload aria-hidden="true" size={16} />
              Fichier
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'camera'}
              onClick={() => navigate('/cameras')}
              className="flex min-h-10 items-center gap-2 rounded-full bg-transparent px-4 text-[13px] font-semibold text-mut"
            >
              <Camera aria-hidden="true" size={16} />
              Caméra 511NY
            </button>
          </div>

          <div
            {...getRootProps()}
            className="flex w-full flex-col items-center gap-4 rounded-card border-2 border-dashed border-ls bg-s0 px-6 py-12 text-center"
          >
            <input {...getInputProps()} ref={inputRef} aria-label="Déposer un fichier" />
            <span className="flex size-14 items-center justify-center rounded-card bg-lane text-onlane shadow-md">
              <CloudUpload aria-hidden="true" size={24} />
            </span>
            <div className="flex flex-col gap-1">
              <span className="text-xl font-semibold">
                {isDragActive ? 'Déposez le fichier ici' : 'Glissez une vidéo ou une image de trafic'}
              </span>
              <span className="text-[15px] text-mut">
                ou{' '}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="font-semibold text-ink underline underline-offset-4"
                >
                  parcourez vos fichiers
                </button>
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {['MP4 ≤ 2 min', 'JPG · PNG', '50 Mo max'].map((badge) => (
                <span key={badge} className="rounded-full bg-s2 px-3 py-1 font-mono text-xs text-mut">
                  {withMidDots(badge)}
                </span>
              ))}
            </div>
          </div>

          {checkingDuration && <p className="text-[13px] text-mut">Lecture de la vidéo…</p>}

          {error && (
            <p role="alert" className="flex items-center gap-2 text-[13px] text-ko">
              <AlertTriangle aria-hidden="true" size={16} />
              {error}
            </p>
          )}

          {file && !error && (
            <p className="text-[13px] text-mut">
              Sélectionné : <span className="font-mono text-ink">{file.name}</span>
              <Sep />
              {formatFileSize(file.size)}
            </p>
          )}

          <div className="flex flex-col gap-3">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-mut uppercase">
              {withMidDots('Récents · cliquez pour réutiliser')}
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {RECENT_FILES.map((recent) => (
                <button
                  key={recent.id}
                  type="button"
                  onClick={() => handleRecentClick(recent)}
                  className="flex flex-col overflow-hidden rounded-card border border-ln bg-s1 text-left"
                >
                  <span className="relative block h-[88px] overflow-hidden bg-[#070a10]">
                    <RoadScene />
                  </span>
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="truncate font-mono text-[13px] font-semibold">{recent.name}</span>
                    <span className="text-xs text-mut">{withMidDots(recent.meta)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
            <h2 className="m-0 text-xl font-semibold">Pour un comptage fiable</h2>
            {TIPS.map((tip) => (
              <div key={tip.title} className="flex gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-s2">
                  <tip.icon aria-hidden="true" size={18} />
                </span>
                <span className="flex flex-col">
                  <span className="text-[13px] font-semibold">{tip.title}</span>
                  <span className="text-[13px] leading-5 text-mut">{tip.body}</span>
                </span>
              </div>
            ))}
          </section>
          <section className="flex gap-3 rounded-card bg-s2 px-5 py-4 text-[13px] leading-5 text-mut">
            <ShieldCheck aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-ink" />
            <span>
              <strong className="font-semibold text-ink">Confidentialité.</strong> Les vidéos sont supprimées 24 h
              après le traitement. Seuls les chiffres restent dans votre historique.
            </span>
          </section>
        </aside>
      </div>

      <div className="sticky bottom-4 mt-auto flex flex-col gap-3 rounded-card border border-ln bg-s1 px-5 py-4 shadow-md md:flex-row md:items-center md:justify-between md:gap-4 md:py-3 md:pr-3 md:pl-6">
        <span className="text-[13px] text-mut">
          {canContinue ? 'Prêt à continuer.' : 'Choisissez une vidéo, une image ou une caméra pour continuer.'}
        </span>
        <Button onClick={() => void handleContinue()} disabled={!canContinue} className="w-full justify-center md:w-auto">
          {kind === 'image' ? 'Continuer : analyser l’image' : 'Continuer : placer la ligne'}
          <ArrowRight aria-hidden="true" size={18} />
        </Button>
      </div>
    </>
  )
}
