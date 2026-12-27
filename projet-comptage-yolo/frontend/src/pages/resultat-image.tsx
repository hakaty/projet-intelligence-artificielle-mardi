import { Download, FileJson, ImageOff, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useImageResult } from '@/api/image-result-cache'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { classColorVar, classLabel, classLabelSingular, toVehicleClass } from '@/lib/classes'
import { baseExportName, downloadBlob, downloadText } from '@/lib/download'
import { renderAnnotatedImage } from '@/lib/annotate-image'
import { computeContainRect, scaleBoxToPercent } from '@/lib/box-scaling'

export function ResultatImagePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const entry = useImageResult(id)
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null)
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setContainerSize({ width, height })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  if (!entry) {
    return (
      <>
        <PageHeader breadcrumb="Résultats" title="Résultat image" />
        <EmptyState
          icon={ImageOff}
          title="Aucun résultat en mémoire"
          description="Cette image a été analysée dans un autre onglet, ou la page a été rechargée. Relancez une analyse."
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

  const { result, imageUrl, confidence, fileName } = entry

  function handleExportJson() {
    downloadText(`${baseExportName(fileName ?? 'resultat')}.json`, JSON.stringify(result, null, 2), 'application/json')
  }

  async function handleExportAnnotated() {
    if (!imageRef.current) return
    setExporting(true)
    try {
      const blob = await renderAnnotatedImage(imageRef.current, result.boxes)
      downloadBlob(`${baseExportName(fileName ?? 'resultat')}_annotee.png`, blob)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb={`Résultats / Image${fileName ? ` · ${fileName}` : ''} · YOLO26n · seuil ${confidence.toFixed(2)}`}
        title={
          <span className="flex items-center gap-4">
            <span className="font-mono">{fileName ?? 'Résultat image'}</span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: 'color-mix(in srgb, var(--ok) 10%, transparent)', color: 'var(--ok)' }}
            >
              <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              Terminé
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
            {imageUrl && (
              <Button size="sm" onClick={() => void handleExportAnnotated()} disabled={exporting}>
                <Download aria-hidden="true" size={16} />
                Image annotée
              </Button>
            )}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section aria-label="Image annotée" className="flex flex-col gap-3">
          <div ref={containerRef} className="relative aspect-video overflow-hidden rounded-card bg-[#070a10] shadow-md">
            {imageUrl ? (
              <>
                <img
                  ref={imageRef}
                  src={imageUrl}
                  alt="Image analysée"
                  className="absolute inset-0 size-full object-contain"
                  onLoad={(event) =>
                    setNaturalSize({
                      width: event.currentTarget.naturalWidth,
                      height: event.currentTarget.naturalHeight,
                    })
                  }
                  crossOrigin="anonymous"
                />
                {naturalSize && containerSize && (
                  <div
                    data-testid="image-overlay"
                    className="absolute"
                    style={(() => {
                      const rect = computeContainRect(
                        containerSize.width,
                        containerSize.height,
                        naturalSize.width,
                        naturalSize.height,
                      )
                      return {
                        left: `${rect.left}%`,
                        top: `${rect.top}%`,
                        width: `${rect.width}%`,
                        height: `${rect.height}%`,
                      }
                    })()}
                  >
                    {result.boxes.map((box, index) => {
                      const vehicleClass = toVehicleClass(box.label)
                      const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
                      const isSelected = selected === index
                      const { left, top, width, height } = scaleBoxToPercent(
                        box,
                        naturalSize.width,
                        naturalSize.height,
                      )
                      return (
                        <button
                          key={index}
                          type="button"
                          aria-label={`${classLabelSingular(box.label)} ${box.confidence.toFixed(2)}`}
                          onClick={() => setSelected(isSelected ? null : index)}
                          className="absolute cursor-pointer rounded-xs border-2"
                          style={{
                            left: `${left}%`,
                            top: `${top}%`,
                            width: `${width}%`,
                            height: `${height}%`,
                            borderColor: `var(${colorVar})`,
                            backgroundColor: `color-mix(in srgb, var(${colorVar}) ${isSelected ? 24 : 12}%, transparent)`,
                            boxShadow: isSelected ? '0 0 0 4px rgba(255,255,255,0.25)' : undefined,
                          }}
                        >
                          <span
                            className="absolute bottom-full left-0 mb-0.5 rounded-xs px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap"
                            // --s0 (fond de page) donne toujours un contraste suffisant ici : les
                            // couleurs de classe (--car/--moto/--bus/--truck) sont foncées en jour
                            // et claires en nuit, --s0 varie exactement à l'inverse.
                            style={{ backgroundColor: `var(${colorVar})`, color: 'var(--s0)' }}
                          >
                            {box.label} {box.confidence.toFixed(2)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 text-white/70">
                <ImageOff aria-hidden="true" size={28} />
                <span className="text-[13px]">Image non disponible (capture caméra)</span>
              </div>
            )}
          </div>
          <p className="m-0 text-[13px] text-mut">
            Cliquez sur une boîte ou sur une ligne du tableau pour la mettre en évidence. Sur une image, il n'y a ni
            ligne ni sens : on compte les véhicules visibles.
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-card border border-ln bg-s1 p-6 shadow-sm">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 text-xl font-semibold">Véhicules visibles</h2>
              <span className="font-mono text-5xl leading-none font-medium tracking-tight">
                {result.boxes.length}
              </span>
            </div>
            {Object.entries(result.counts).map(([apiClass, count]) => {
              const vehicleClass = toVehicleClass(apiClass)
              const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
              const max = Math.max(1, ...Object.values(result.counts))
              return (
                <div key={apiClass} className="grid grid-cols-[96px_1fr_24px] items-center gap-3 text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-xs" style={{ backgroundColor: `var(${colorVar})` }} />
                    {classLabel(apiClass)}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-s2">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(count / max) * 100}%`, backgroundColor: `var(${colorVar})` }}
                    />
                  </span>
                  <span className="text-right font-mono">{count}</span>
                </div>
              )
            })}
          </section>

          <section aria-label="Détections" className="overflow-hidden rounded-card border border-ln bg-s1 shadow-sm">
            <div className="grid grid-cols-[40px_1fr_1.2fr_64px] gap-3 bg-s2 px-5 py-3 text-xs font-semibold text-mut">
              <span>ID</span>
              <span>Classe</span>
              <span>Confiance</span>
              <span className="text-right">Boîte</span>
            </div>
            {result.boxes.map((box, index) => {
              const vehicleClass = toVehicleClass(box.label)
              const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
              const isSelected = selected === index
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSelected(isSelected ? null : index)}
                  className="grid w-full grid-cols-[40px_1fr_1.2fr_64px] items-center gap-3 border-t border-ln px-5 py-0 text-left text-[13px]"
                  style={{
                    minHeight: 48,
                    background: isSelected ? 'var(--lanes)' : 'transparent',
                    boxShadow: isSelected ? 'inset 4px 0 0 var(--lane)' : undefined,
                  }}
                >
                  <span className="font-mono text-mut">#{index + 1}</span>
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-xs" style={{ backgroundColor: `var(${colorVar})` }} />
                    {classLabelSingular(box.label)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-s2">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${box.confidence * 100}%`, backgroundColor: `var(${colorVar})` }}
                      />
                    </span>
                    <span className="font-mono">{box.confidence.toFixed(2)}</span>
                  </span>
                  <span className="text-right font-mono text-mut">
                    {Math.round(box.x2 - box.x1)}×{Math.round(box.y2 - box.y1)}
                  </span>
                </button>
              )
            })}
          </section>
        </aside>
      </div>
    </>
  )
}
