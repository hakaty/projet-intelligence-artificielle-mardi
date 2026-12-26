# rag/ : assistant réglementaire, caméras 511NY et voix · Membre 4 (El Mehdi Benali)

Fonctionnalités du cahier : BE11, BE13, service 511NY, cas UC9, UC11, UC17, UC18.
Toutes les commandes se lancent depuis `projet-comptage-yolo/rag`, avec Python 3.11.

| Fichier | Contenu |
|---|---|
| `assistant/service.py` | `ask()` : recherche, reranker, abstention, LLM, vérification des citations |
| `assistant/index.py` | BGE-M3 + BM25 dans Qdrant (fusion RRF), reranker |
| `assistant/decoupage.py` | PDF, Markdown ou texte vers un passage par article |
| `assistant/llm.py` | API compatible OpenAI (Mistral), sinon Ollama |
| `assistant/cameras.py` | `list_cameras()`, `capture_camera()` |
| `assistant/voice.py` | `transcribe()` avec faster-whisper |
| `assistant/corpus_admin.py` | documents, réindexation et mesures pour l'écran Corpus |
| `assistant/config.py` | tous les réglages |
| `scripts/` | télécharger le corpus, l'indexer |
| `eval/` | 50 questions, comparaison de l'approche A et de l'approche B |

## 1. Installer

```
python -m venv .venv
.venv\Scripts\activate                   # Windows ; Linux/Mac : source .venv/bin/activate
pip install -r requirements.txt
docker compose -f ../docker-compose.yml up -d qdrant
python -m scripts.telecharger_corpus     # ou déposer les PDF officiels dans corpus/pdf/
python -m scripts.indexer
python -m pytest
```

Au premier lancement, les modèles sont téléchargés depuis Hugging Face (environ 1,6 Go).

## 2. Variables d'environnement

| Variable | Rôle | Par défaut |
|---|---|---|
| `LLM_API_KEY` | clé du LLM ; sans clé, Ollama est utilisé | aucune |
| `LLM_BASE_URL`, `LLM_MODEL` | API compatible OpenAI | Mistral, `mistral-small-latest` |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | LLM local (`ollama pull qwen2.5:3b`) | `localhost:11434`, `qwen2.5:3b` |
| `NY511_API_KEY` | clé 511NY, jamais dans un fichier suivi par Git | aucune |
| `QDRANT_URL` | base vectorielle ; `http://qdrant:6333` dans Docker Compose | `http://localhost:6333` |
| `RAG_SEUIL`, `RAG_CANDIDATS` | seuil d'abstention, passages donnés au reranker | voir `config.py` |
| `RAG_CORPUS_DIR`, `RAG_DATA_DIR` | dossiers du corpus et du registre | `corpus/pdf`, `data` |

Si Qdrant, le LLM, 511NY ou une dépendance manque, l'API répond **503** avec un message clair.

**Caméras 511NY : hors service pour l'instant.** Constaté le 25/12/2026 : `https://511ny.org/api/getcameras` renvoie une page
web au lieu de la liste. L'accès se demande par formulaire (https://511ny.org/help/24) et la liste est maintenant en XML :
`assistant/cameras.py` devra être adapté quand l'accès sera accordé. Pour la démo, utiliser une image ou une vidéo.

## 3. Essayer avec l'API

```
cd ../backend
$env:PYTHONPATH=".;..\ml;..\rag"         # Linux/Mac : export PYTHONPATH=.:../ml:../rag
python -m uvicorn app.api.main:app --reload
```

## 4. Évaluer

```
pip install -r requirements-eval.txt
python -m eval.evaluer                       # recherche seule, sans LLM
python -m eval.evaluer --reponses --ragas    # réponses, fidélité, pertinence
mlflow ui --backend-store-uri sqlite:///data/mlflow.db
```

Recherche mesurée sur les 40 questions dont la réponse est dans le corpus (570 passages, 10 candidats) :

| Variante | MRR | Recall@5 |
|---|---|---|
| A : morceaux de taille fixe, vecteurs seuls | 0,75 | 0,88 |
| B1 : un passage par article | 0,87 | 0,93 |
| B2 : + BM25 (hybride) | 0,83 | 0,90 |
| B3 : + reranker (retenue) | **0,93** | **0,95** |

Réponses mesurées le 25/12/2026 sur les 50 questions, avec l'API Groq :

| Mesure | Résultat | Cible |
|---|---|---|
| Fidélité (RAGAS) | **0,96** | ≥ 0,85 |
| Pertinence (RAGAS) | 0,799 | ≥ 0,80 |
| Citations exactes | 37 sur 38 (97 %) | ≥ 90 % |
| Abstentions correctes (hors corpus) | 10 sur 10 | ≥ 90 % |
| Questions du corpus avec réponse | 38 sur 40 | |
| Temps moyen de réponse | 4,0 s (maximum 8 s) | ≤ 5 s |

- LLM : `qwen/qwen3.8-27b` répond, `openai/gpt-oss-120b` note la fidélité, `openai/gpt-oss-20b` la pertinence. Mistral
  était prévu, mais son API refusait la clé (erreur 402, abonnement demandé).
- RAGAS note les 38 réponses données. La pertinence utilise 2 questions générées par réponse (3 par défaut).
- Le temps moyen porte sur ces 38 réponses, sans la pause entre deux questions.
- L'offre gratuite de Groq limite à 100 requêtes par jour et par modèle. Pour refaire la mesure, avec `LLM_API_KEY`,
  `LLM_BASE_URL=https://api.groq.com/openai/v1` et `LLM_MODEL=qwen/qwen3.8-27b` dans l'environnement :
  `python -m eval.evaluer --reponses --ragas --pause 12 --juge-fidelite openai/gpt-oss-120b --juge-pertinence openai/gpt-oss-20b`.
  Si la limite est atteinte, relancer plus tard en ajoutant `--reprendre`.

Remarques :

- BM25 seul n'améliore pas la recherche sur ces questions ; le gain vient du découpage et du reranker.
- Seuil d'abstention : 0,35 refuse 6 bonnes questions sur 40. Avec 0,10, 2 sont refusées et 9 questions hors corpus
  sur 10 sont arrêtées avant le LLM. Ce seuil a été choisi sur ces mêmes 50 questions : à confirmer sur d'autres.
- Temps sur un PC portable (i5-1145G7) : 30 à 50 s par réponse avec Ollama, contre 4,0 s en moyenne avec Groq.
  L'objectif de 5 s demande donc un LLM par API.
- **`qwen2.5:3b` se trompe parfois de chiffre** : 90 km/h au lieu de 70 pour un camion de 25 tonnes, avec le bon article
  cité. Pour la démo, utiliser un LLM par API.

## 5. À demander à Malak (backend/)

- `POST /v1/rag/transcribe` : enregistrer le fichier reçu, appeler `assistant.voice.transcribe(chemin)`.
  La fonction supprime le fichier. `ValueError` = 422.
- `GET` et `POST /v1/rag/documents`, `DELETE /v1/rag/documents/{id}`, `POST /v1/rag/documents/reindex` :
  fonctions de `assistant.corpus_admin`, réservées au rôle admin. `KeyError` = 404, `ValueError` = 422,
  `RuntimeError` = 409.
  L'interface attend `title` et les états `indexe`, `a_indexer`, `erreur` ; `corpus_admin` renvoie
  `name` et `indexed`, `pending`, `error`, comme dans la fiche de tâches : la route doit traduire.
- `backend/Dockerfile` : installer `rag/requirements.txt`. `docker-compose.yml` : `QDRANT_URL=http://qdrant:6333`,
  et des volumes pour `/srv/rag/corpus`, `/srv/rag/data` et le cache Hugging Face.
- `run_job` lit `counted.total`, mais `count_video` de Hajar renvoie un dictionnaire : le comptage vidéo échoue.
- `test_rag_repond_503_tant_que_membre_4_n_a_pas_livre` passe en CI, mais échouera sur un PC où le RAG est installé et indexé.

## 6. Limites connues

- Le corpus téléchargé vient de copies en ligne (maloi.ma, maroctl.com), avec quelques fautes de
  numérisation. Six articles de la loi (59, 174, 280, 288, 306, 311) n'y sont qu'en arabe et manquent donc.
  La version exacte (avec ou sans la loi 116-14) n'est pas indiquée : vérifier au Bulletin officiel.
- Un PDF scanné doit passer dans un outil d'OCR avant d'être ajouté.
- `capture_camera` analyse 5 images de l'extrait et renvoie la plus chargée : c'est une détection,
  pas un comptage par ligne.
