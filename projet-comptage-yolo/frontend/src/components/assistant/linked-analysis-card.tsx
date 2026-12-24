import { BarChart3, X } from 'lucide-react'

export function LinkedAnalysisCard({
  fileName,
  summary,
  onRemove,
}: {
  fileName: string
  summary: string
  onRemove: () => void
}) {
  return (
    <div className="flex items-center gap-3 rounded-control border border-ln bg-s1 px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-control" style={{ background: 'var(--trucks)', color: 'var(--truck)' }}>
        <BarChart3 aria-hidden="true" size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-semibold text-ink">
          Lié à l'analyse <span className="font-mono">{fileName}</span>
        </span>
        <span className="truncate text-xs text-mut">{summary}</span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="flex min-h-10 items-center gap-1.5 rounded-control px-3 text-[13px] font-semibold text-ink hover:bg-s2"
      >
        <X aria-hidden="true" size={14} />
        Retirer
      </button>
    </div>
  )
}
