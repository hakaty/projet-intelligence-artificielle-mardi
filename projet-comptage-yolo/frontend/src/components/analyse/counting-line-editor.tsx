import { ArrowDown, ArrowUp } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { clampHandle, type CountingLine, type LineHandle } from '@/lib/counting-line'

const SMALL_STEP = 0.01
const LARGE_STEP = 0.05

type HandleKey = 'a' | 'b'

/**
 * Ligne de comptage déplaçable sur l'image extraite de la vidéo : 2 poignées, souris,
 * doigt (pointer events) et clavier (flèches, Maj = grand pas). Les coordonnées restent
 * en 0-1 à l'écran ; la conversion en pixels se fait à l'envoi (`toPixelLine`).
 */
export function CountingLineEditor({
  line,
  onChange,
  reversed = false,
}: {
  line: CountingLine
  onChange: (next: CountingLine) => void
  /** « Inverser les sens » : échange les libellés Entrées/Sorties affichés (F04). */
  reversed?: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<HandleKey | null>(null)

  const updateHandle = useCallback(
    (key: HandleKey, handle: LineHandle) => {
      onChange({ ...line, [key]: clampHandle(handle) })
    },
    [line, onChange],
  )

  const positionFromEvent = useCallback((clientX: number, clientY: number): LineHandle | null => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return null
    return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height }
  }, [])

  function handlePointerDown(key: HandleKey) {
    return (event: React.PointerEvent) => {
      event.preventDefault()
      ;(event.target as Element).setPointerCapture(event.pointerId)
      setDragging(key)
    }
  }

  function handlePointerMove(event: React.PointerEvent) {
    if (!dragging) return
    const position = positionFromEvent(event.clientX, event.clientY)
    if (position) updateHandle(dragging, position)
  }

  function handlePointerUp() {
    setDragging(null)
  }

  function handleKeyDown(key: HandleKey) {
    return (event: React.KeyboardEvent) => {
      const step = event.shiftKey ? LARGE_STEP : SMALL_STEP
      const current = line[key]
      let next: LineHandle | null = null
      if (event.key === 'ArrowLeft') next = { x: current.x - step, y: current.y }
      else if (event.key === 'ArrowRight') next = { x: current.x + step, y: current.y }
      else if (event.key === 'ArrowUp') next = { x: current.x, y: current.y - step }
      else if (event.key === 'ArrowDown') next = { x: current.x, y: current.y + step }
      if (next) {
        event.preventDefault()
        updateHandle(key, next)
      }
    }
  }

  const left: HandleKey = line.a.x <= line.b.x ? 'a' : 'b'

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 touch-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <svg aria-hidden="true" className="absolute inset-0 size-full">
        <line
          x1={`${line.a.x * 100}%`}
          y1={`${line.a.y * 100}%`}
          x2={`${line.b.x * 100}%`}
          y2={`${line.b.y * 100}%`}
          stroke="#ffc531"
          strokeWidth={4}
          strokeLinecap="round"
          style={{ filter: 'drop-shadow(0 0 6px rgba(255,197,49,0.6))' }}
        />
      </svg>

      <span
        data-testid="line-label-top"
        className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-[#070a10cc] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white"
        style={{ left: `${((line.a.x + line.b.x) / 2) * 100}%`, top: `${((line.a.y + line.b.y) / 2) * 100 - 9}%` }}
      >
        {reversed ? (
          <>
            <ArrowUp aria-hidden="true" size={14} />
            Sorties
          </>
        ) : (
          <>
            <ArrowDown aria-hidden="true" size={14} />
            Entrées
          </>
        )}
      </span>
      <span
        data-testid="line-label-bottom"
        className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-[#070a10cc] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white/70"
        style={{ left: `${((line.a.x + line.b.x) / 2) * 100}%`, top: `${((line.a.y + line.b.y) / 2) * 100 + 9}%` }}
      >
        {reversed ? (
          <>
            <ArrowDown aria-hidden="true" size={14} />
            Entrées
          </>
        ) : (
          <>
            <ArrowUp aria-hidden="true" size={14} />
            Sorties
          </>
        )}
      </span>

      {(['a', 'b'] as const).map((key) => {
        const handle = line[key]
        const label = key === left ? 'Poignée gauche' : 'Poignée droite'
        return (
          <button
            key={key}
            type="button"
            aria-label={`${label} de la ligne de comptage`}
            onPointerDown={handlePointerDown(key)}
            onKeyDown={handleKeyDown(key)}
            className="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full border-[3px] border-lane bg-[#070a10] active:cursor-grabbing"
            style={{ left: `${handle.x * 100}%`, top: `${handle.y * 100}%` }}
          >
            <span className="sr-only">{label}</span>
          </button>
        )
      })}
    </div>
  )
}
