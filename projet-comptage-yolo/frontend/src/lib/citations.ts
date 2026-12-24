export interface TextToken {
  type: 'text'
  value: string
}

export interface CitationToken {
  type: 'citation'
  /** Index 0-based dans `sources` (le `[1]` du texte vaut `sources[0]`). */
  index: number
  raw: string
}

export type AnswerToken = TextToken | CitationToken

const CITATION_RE = /\[(\d+)\]/g

/** Découpe une réponse en texte brut (affiché tel quel) et marqueurs `[n]` à transformer en pastilles. */
export function parseAnswer(text: string): AnswerToken[] {
  const tokens: AnswerToken[] = []
  let lastIndex = 0
  for (const match of text.matchAll(CITATION_RE)) {
    const start = match.index ?? 0
    if (start > lastIndex) tokens.push({ type: 'text', value: text.slice(lastIndex, start) })
    tokens.push({ type: 'citation', index: Number(match[1]) - 1, raw: match[0] })
    lastIndex = start + match[0].length
  }
  if (lastIndex < text.length) tokens.push({ type: 'text', value: text.slice(lastIndex) })
  return tokens
}
