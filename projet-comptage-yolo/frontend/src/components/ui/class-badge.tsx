import { cn } from '@/lib/utils'

export type VehicleClass = 'voiture' | 'moto' | 'bus' | 'camion'

const CLASS_LABEL: Record<VehicleClass, string> = {
  voiture: 'Voiture',
  moto: 'Moto',
  bus: 'Bus',
  camion: 'Camion',
}

const CLASS_COLOR_VAR: Record<VehicleClass, string> = {
  voiture: '--car',
  moto: '--moto',
  bus: '--bus',
  camion: '--truck',
}

export function ClassBadge({
  vehicleClass,
  count,
  className,
}: {
  vehicleClass: VehicleClass
  count?: number
  className?: string
}) {
  const colorVar = CLASS_COLOR_VAR[vehicleClass]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold',
        className,
      )}
      style={{
        color: `var(${colorVar})`,
        backgroundColor: `color-mix(in srgb, var(${colorVar}) 16%, transparent)`,
      }}
    >
      <span
        aria-hidden="true"
        className="size-2 rounded-full"
        style={{ backgroundColor: `var(${colorVar})` }}
      />
      {CLASS_LABEL[vehicleClass]}
      {typeof count === 'number' && (
        <span className="font-mono tabular-nums">{count}</span>
      )}
    </span>
  )
}
