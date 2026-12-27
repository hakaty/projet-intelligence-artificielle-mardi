# État des livrables (L1–L10)

Vérifié fichier par fichier le 2026-12-27, d'après le contenu réel du dépôt (branche `main` après
la PR #50). Les livrables sont définis dans `cahier-des-charges/Cahier-des-charges-Comptage-YOLO.md`
(section 8.1, vers la ligne 1315).

| N° | Livrable | Statut | Preuve | Responsable | Ce qui reste |
|---|---|---|---|---|---|
| L1 | Dépôt Git | 🟡 | `projet-comptage-yolo/README.md` (contexte, répartition, branchement des modules) | Tous / Youssef (F11b) | README final (relecture, liens, captures) prévu en F11b |
| L2 | API | ✅ | `backend/app/api/main.py` (FastAPI, `/docs`) ; `backend/app/api/security.py` (JWT HS256, `require_admin` → 403) ; `backend/app/api/ratelimit.py` (`rate_limit`, appliqué sur `/v1/*`, `/v1/me`, `/v1/admin/users`) | Malak (M2) | — |
| L3 | Interface | ✅ | `frontend/src/pages/` : 15 fichiers d'écran (dont `not-found.tsx` pour le 404) ; `frontend/src/api/client.ts` (`axios.create({ baseURL: '/api' })`) ; `frontend/src/test/production-no-mock-fallback.test.tsx` ; captures `docs/captures_frontend/f09b/` (16 PNG, API réelle) | Youssef (M3) | — |
| L4 | Tests | 🟡 | Backend : `backend/tests/` = 3 fichiers, 16 fonctions `test_*` (9 + 6 + 1). Bruno : `api-tests/` = 8 requêtes `.bru` numérotées (01 à 08). CI : `.github/workflows/projet.yml`, **3 jobs** (`backend`, `frontend`, `ml`) — pas 5. Frontend : `frontend/src/test/` = 37 fichiers `*.test.*` | Tous | Corriger la mention « CI 5 jobs » dans les supports de présentation (3 jobs réels) ; chiffre de couverture Vitest/pytest à relire dans l'artefact CI, pas trouvé de rapport figé dans le dépôt |
| L5 | Conteneurs | ✅ | `docker-compose.yml` : 4 services (`api`, `mlflow`, `qdrant`, `web`), healthcheck sur `api` (`/health`, 30s/5s/3) ; `backend/Dockerfile` (utilisateur `appuser`, UID 10001, non-root) | Malak (M2) | `frontend/Dockerfile` (image finale `nginx:alpine`) démarre encore en root — écart assumé, documenté dans `DEPLOYMENT.md` section 5 |
| L6 | MLOps | 🟡 | MLflow : `ml/requirements.txt` (`mlflow==3.19.0`), service `mlflow` dans `docker-compose.yml`. DVC : `ml/.dvc/`, `ml/dvc.yaml`, `ml/data/ua_detrac.dvc`, `ml/data/videos.dvc` présents | Hajar (M1) | `ml/.dvc/config` ne contient aucun remote distant configuré : les données versionnées ne sont pas poussées vers un stockage distant |
| L7 | Déploiement | 🟡 | `DEPLOYMENT.md` (procédure Docker Compose, variables d'env, vérification `/health`) ; section 5 « État réel et écarts assumés » déclare explicitement l'absence d'URL en ligne et l'absence de HTTPS | Malak (M2) | Pas d'hébergement cloud, pas de reverse proxy TLS devant Nginx |
| L8 | Rapport | ⏳ | Pas de fichier `.tex` dans le dépôt ; chapitres en Markdown : `backend/rapport/chapitre_membre2.md`, `ml/rapport/chapitre_membre1.md` (+ `demo_membre1.md`), `rag/rapport/chapitre_membre4.md` | Tous | Chapitre frontend (Youssef) à vérifier ; assemblage final en un document unique (PDF) non trouvé |
| L9 | Soutenance | ⏳ | `docs/DEMO.md` n'existait pas avant F11a (créé par cette tâche) | Tous (répartition dans `docs/DEMO.md`) | Répétition de la démo avec l'équipe, vidéo de secours (F11b) |
| L10 (bonus) | Assistant RAG | ✅ | `rag/README.md` et `rag/rapport/chapitre_membre4.md` : recherche mesurée sur 40 questions (570 passages, 10 candidats) — meilleure variante B3 (par article + hybride + reranker) : **MRR 0,93**, **Recall@5 0,95** ; réponses mesurées le 25/12/2026 sur 50 questions (Groq) : **Fidélité RAGAS 0,96**, Pertinence RAGAS 0,799, citations exactes 37/38 (97 %), **abstentions correctes (hors corpus) 10/10**, temps moyen 4,0 s | Mehdi (M4) | — |

## Limites connues

- L'API 511NY (caméras de l'État de New York) est inaccessible depuis le 25/12/2026 ; le message est
  géré clairement côté interface (`frontend/src/pages/cameras.tsx` : « Service de caméras 511NY
  indisponible. Vous pouvez analyser une vidéo ou une image. »), avec une capture de cet état dans
  `docs/captures_frontend/f09b/14_Cameras_indisponible.png`.
- Aucune URL publique : l'application ne tourne qu'en local via `docker compose up --build`
  (voir `DEPLOYMENT.md`).
- L'assistant RAG (`/assistant`) nécessite une clé LLM (`LLM_API_KEY`, API Groq utilisée pour les
  mesures) et un index Qdrant déjà construit à partir du corpus (`rag/corpus/`) ; sans ces deux
  éléments, les requêtes à `/v1/rag/ask` échouent.
