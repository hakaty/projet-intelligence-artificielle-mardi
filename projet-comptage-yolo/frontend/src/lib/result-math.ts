/** Petits calculs purs partagés par les écrans Résultats (testables sans rendu). */

export function sumByClass(byClass: Record<string, number>): number {
  return Object.values(byClass).reduce((sum, value) => sum + value, 0)
}

export function percentOf(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0
}
