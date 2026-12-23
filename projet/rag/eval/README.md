# Évaluation de l'assistant

`questions.jsonl` : 50 questions de référence, une par ligne :
`{"question": "...", "reponse_attendue": "...", "articles": ["Art. 64"]}`.
Métriques RAGAS (Recall@5, MRR, fidélité, pertinence) suivies dans MLflow.
