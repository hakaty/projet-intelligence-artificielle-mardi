import { classLabel, directionLabel } from '@/lib/classes'
import type { CountOutWithExtras } from '@/api/types'

function csvEscape(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csvRow(values: (string | number)[]): string {
  return values.map(csvEscape).join(',')
}

/**
 * CSV « classe, sens, nombre » ; ajoute une section passages (horodatage, classe, sens)
 * si `by_class_direction` / `passages` sont présents — jamais de ligne inventée sinon.
 */
export function buildResultCsv(result: CountOutWithExtras): string {
  const lines: string[] = [csvRow(['classe', 'sens', 'nombre'])]

  for (const [apiClass, total] of Object.entries(result.by_class)) {
    const byDirection = result.by_class_direction?.[apiClass]
    if (byDirection) {
      lines.push(csvRow([classLabel(apiClass), directionLabel('in'), byDirection.in]))
      lines.push(csvRow([classLabel(apiClass), directionLabel('out'), byDirection.out]))
    } else {
      lines.push(csvRow([classLabel(apiClass), 'Les deux sens', total]))
    }
  }

  if (result.passages && result.passages.length > 0) {
    lines.push('')
    lines.push(csvRow(['t_s', 'classe', 'sens']))
    for (const passage of result.passages) {
      lines.push(csvRow([passage.t_s, classLabel(passage.label), directionLabel(passage.direction)]))
    }
  }

  return lines.join('\n')
}
