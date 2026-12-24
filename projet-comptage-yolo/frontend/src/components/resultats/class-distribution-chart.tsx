import { classColorVar, classLabel, toVehicleClass } from '@/lib/classes'

/**
 * Graphique de repli quand `passages` est absent (jeu « actuel ») : simple répartition
 * par classe, pas de courbe temporelle puisqu'on n'a pas les horodatages.
 */
export function ClassDistributionChart({ byClass }: { byClass: Record<string, number> }) {
  const entries = Object.entries(byClass)
  const max = Math.max(1, ...entries.map(([, count]) => count))

  return (
    <div className="flex items-end gap-4" style={{ height: 160 }}>
      {entries.map(([apiClass, count]) => {
        const vehicleClass = toVehicleClass(apiClass)
        const colorVar = vehicleClass ? classColorVar(vehicleClass) : '--lane'
        return (
          <div key={apiClass} className="flex flex-1 flex-col items-center justify-end gap-2" style={{ height: '100%' }}>
            <span className="font-mono text-xs text-mut">{count}</span>
            <span
              className="w-full rounded-t"
              style={{ height: `${(count / max) * 100}%`, backgroundColor: `var(${colorVar})` }}
            />
            <span className="text-xs text-mut">{classLabel(apiClass)}</span>
          </div>
        )
      })}
    </div>
  )
}
