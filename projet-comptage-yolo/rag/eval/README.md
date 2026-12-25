# Évaluation de l'assistant

`questions.jsonl` : 50 questions, une par ligne, écrites à partir du texte des articles :
`{"question": "...", "reponse_attendue": "...", "articles": ["Décret 2-10-420, Art. 15"], "type": "simple"}`

- 30 `simple` (un article), 10 `deux_articles`, 10 `hors_corpus` (`articles` vide : l'assistant doit s'abstenir).
- L'article est précédé du texte, car la loi et le décret ont tous les deux un article 15.

`evaluer.py` compare l'approche A (morceaux de taille fixe, vecteurs seuls) à l'approche B, étape par étape :
par article, puis recherche hybride, puis reranker. Résultats dans MLflow, expérience `assistant-rag`.
