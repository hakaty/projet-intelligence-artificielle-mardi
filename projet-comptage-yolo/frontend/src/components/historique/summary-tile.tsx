import type { LucideIcon } from 'lucide-react'

/** Une tuile dont la donnée manque affiche « — » avec une info-bulle explicative. */
export function SummaryTile({
  icon: Icon,
  label,
  value,
  subtitle,
}: {
  icon: LucideIcon
  label: string
  value: string | number | null
  subtitle: string
}) {
  const missing = value === null
  return (
    <div className="flex flex-col gap-1 rounded-card border border-ln bg-s1 p-5 shadow-sm">
      <span className="flex items-center gap-2 text-[13px] font-semibold text-mut">
        <Icon aria-hidden="true" size={16} />
        {label}
      </span>
      <span
        className="font-mono text-4xl leading-tight font-medium"
        title={missing ? "Donnée pas encore fournie par l'API" : undefined}
        aria-label={missing ? `${label} : donnée pas encore fournie par l'API` : undefined}
      >
        {missing ? '—' : value}
      </span>
      <span className="text-xs text-mut">{subtitle}</span>
    </div>
  )
}
