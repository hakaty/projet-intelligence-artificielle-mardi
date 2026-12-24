/** Téléchargements générés entièrement dans le navigateur (aucun appel serveur). */

export function downloadText(fileName: string, content: string, mimeType: string): void {
  downloadBlob(fileName, new Blob([content], { type: mimeType }))
}

export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

/** `carrefour_maarif.mp4` + `2026-10-27` → `carrefour_maarif_2026-10-27`. */
export function baseExportName(sourceName: string, date = new Date()): string {
  const withoutExt = sourceName.replace(/\.[^.]+$/, '')
  const isoDate = date.toISOString().slice(0, 10)
  return `${withoutExt}_${isoDate}`
}
