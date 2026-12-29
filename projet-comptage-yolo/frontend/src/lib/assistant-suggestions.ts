export interface AssistantSuggestion {
  label: string
  question: string
}

/**
 * Suggestions réglementaires selon les classes détectées, envoyées à l'assistant avec le
 * contexte du comptage (séparer_contexte() côté serveur). Chacune a été vérifiée séparément
 * (score du reranker et réponse sourcée, voir rapport) : on ne propose pas « Que peux-tu me
 * dire sur les N véhicules comptés ? », hors corpus, qui aboutissait à une abstention.
 */
export function buildAssistantSuggestions(byClass: Record<string, number>): AssistantSuggestion[] {
  const suggestions: AssistantSuggestion[] = []

  if ((byClass.truck ?? 0) > 0 || (byClass.bus ?? 0) > 0) {
    suggestions.push({
      label: 'Catégorie de permis pour les poids lourds',
      question: 'Quelle est la catégorie de permis pour les poids lourds ?',
    })
  }
  if ((byClass.motorcycle ?? 0) > 0) {
    suggestions.push({ label: 'Port du casque à moto', question: 'Port du casque pour les motocyclistes ?' })
  }
  suggestions.push({
    label: 'Vitesse maximale en agglomération',
    question: 'Quelle est la vitesse maximale en agglomération ?',
  })

  return suggestions
}
