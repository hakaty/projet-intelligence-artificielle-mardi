import type { VehicleClass } from '@/components/ui/class-badge'

/**
 * L'API renvoie les classes COCO en anglais (`car`, `motorcycle`, `bus`, `truck`)
 * et les sens en `in` / `out`. L'affichage est toujours en français.
 */
export type ApiVehicleClass = 'car' | 'motorcycle' | 'bus' | 'truck'
export type DirectionKey = 'in' | 'out'

export const CLASS_TO_FRENCH: Record<ApiVehicleClass, VehicleClass> = {
  car: 'voiture',
  motorcycle: 'moto',
  bus: 'bus',
  truck: 'camion',
}

/** Pluriel : utilisé partout (tuiles, légendes, exports) sauf le tableau du Résultat image. */
export const CLASS_LABEL_FR: Record<ApiVehicleClass, string> = {
  car: 'Voitures',
  motorcycle: 'Motos',
  bus: 'Bus',
  truck: 'Camions',
}

/** Singulier : une ligne du tableau de détections = un seul véhicule. */
export const CLASS_LABEL_FR_SINGULAR: Record<ApiVehicleClass, string> = {
  car: 'Voiture',
  motorcycle: 'Moto',
  bus: 'Bus',
  truck: 'Camion',
}

export const DIRECTION_LABEL_FR: Record<DirectionKey, string> = {
  in: 'Entrées',
  out: 'Sorties',
}

/** Variable CSS de couleur (`--car`, `--moto`…) pour une classe, en français ou en anglais. */
const CLASS_COLOR_VAR: Record<VehicleClass, string> = {
  voiture: '--car',
  moto: '--moto',
  bus: '--bus',
  camion: '--truck',
}

export function classColorVar(vehicleClass: VehicleClass): string {
  return CLASS_COLOR_VAR[vehicleClass]
}

function isApiVehicleClass(value: string): value is ApiVehicleClass {
  return value in CLASS_LABEL_FR
}

function isDirectionKey(value: string): value is DirectionKey {
  return value in DIRECTION_LABEL_FR
}

/** Traduit une classe anglaise de l'API vers son libellé français (pluriel) ; valeur brute si inconnue. */
export function classLabel(apiClass: string): string {
  return isApiVehicleClass(apiClass) ? CLASS_LABEL_FR[apiClass] : apiClass
}

/** Variante singulier, pour une ligne représentant un seul véhicule (tableau du Résultat image). */
export function classLabelSingular(apiClass: string): string {
  return isApiVehicleClass(apiClass) ? CLASS_LABEL_FR_SINGULAR[apiClass] : apiClass
}

/** Convertit une classe anglaise de l'API vers la clé française attendue par `ClassBadge`. */
export function toVehicleClass(apiClass: string): VehicleClass | undefined {
  return isApiVehicleClass(apiClass) ? CLASS_TO_FRENCH[apiClass] : undefined
}

/** Traduit une clé de sens (`in` / `out`) vers son libellé français ; renvoie la valeur brute si inconnue. */
export function directionLabel(direction: string): string {
  return isDirectionKey(direction) ? DIRECTION_LABEL_FR[direction] : direction
}
