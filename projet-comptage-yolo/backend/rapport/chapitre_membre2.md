# API FastAPI, sécurité et intégration des membres

*Chapitre du Membre 2 (Malak Azalim).*

## 1. Architecture de l'API

L'API est un service FastAPI unique (`backend/app/api/main.py`) qui expose `/health`,
`/auth/token`, `/v1/me` et le routeur `v1` (`backend/app/api/routes.py`). Les contrats
d'échange sont des modèles Pydantic dans `schemas.py` : ils génèrent automatiquement la
documentation OpenAPI sur `/docs` et servent de référence aux autres membres.

| Groupe | Routes principales |
|---|---|
| Détection et comptage | `POST /v1/detect/image`, `POST /v1/count/video`, `GET /v1/jobs`, `GET /v1/history`, `GET /v1/jobs/{id}`, `GET /v1/jobs/{id}/video` |
| Assistant et caméras | `POST /v1/rag/ask`, `POST /v1/rag/transcribe`, `GET /v1/cameras`, `POST /v1/cameras/{id}/capture` |
| Administration | `GET /v1/admin/users`, `POST/PATCH/DELETE /v1/admin/users`, `POST /v1/admin/users/{id}/reset-password`, `GET /v1/rag/documents`, `POST /v1/rag/documents`, `DELETE /v1/rag/documents/{id}`, `POST /v1/rag/documents/reindex`, `GET /v1/rag/status`, `POST /v1/admin/purge` |

Le comptage vidéo est asynchrone : `POST /v1/count/video` enregistre le fichier dans
`backend/data/media/`, crée un `CountingJob` (`pending`) et renvoie **202** avec un `job_id`.
La tâche de fond `run_job` passe le job en `running`, appelle `comptage.inference.count_video`
avec `annotated_path` et `on_progress` (progression enregistrée tous les 2 % au plus),
puis écrit le `CountResult` : chiffres de base, colonne `extras` en JSON pour les détails
(`by_class_direction`, `passages`, `duration_s`, `processing_s`, `speed_kmh`) et chemin de la
vidéo annotée, servie par `GET /v1/jobs/{id}/video` avec le même contrôle de propriétaire.

La persistance est une base SQLite unique (`app/db.py`, `DATABASE_URL`) avec cinq tables :
`users`, `media_files`, `counting_jobs`, `count_results` et la colonne `extras`. Une
migration légère au démarrage ajoute `users.active` aux bases existantes. `purge_expired()`
est appelée au démarrage et après chaque téléversement : après 24 h, elle supprime les
médias, les vidéos annotées, les résultats et les jobs expirés.

## 2. Sécurité

- **Mots de passe** : hachés avec bcrypt (`hash_password` / `verify_password`), jamais en clair
  ni dans Git. Les comptes de démonstration ne sont créés que si `DEMO_PASSWORD` est défini.
- **Authentification** : JWT signé en HS256 (`sub`, `role`, `exp`, 30 min) ; un jeton absent ou
  invalide, ou un compte inactif, donne **401**.
- **Autorisation** : les routes de l'écran Corpus et de la gestion des comptes exigent le rôle
  admin (**403** pour un utilisateur simple). Côté serveur, un compte ne peut pas agir sur
  lui-même et le dernier administrateur actif ne peut être ni supprimé, ni désactivé, ni
  rétrogradé (**409**). `reset-password` renvoie le mot de passe temporaire une seule fois.
- **Limite de débit** : `ratelimit.py` autorise 60 requêtes par minute et par IP sur le routeur
  `/v1`, sinon **429**.
- **Secrets** : `JWT_SECRET`, `DEMO_PASSWORD`, `LLM_API_KEY`, `NY511_API_KEY` restent dans
  `.env` (ignoré par Git) ; `.env.example` ne contient aucune valeur réelle.
- **Téléversements** : la vidéo/audio est bornée (5 Mo pour l'audio, 30 s côté
  `assistant.voice.transcribe`), le fichier audio temporaire est toujours supprimé.

## 3. Intégration des autres membres

`backend/app/integrations.py` est le seul pont vers `ml/` et `rag/` : il importe les modules
à la demande et convertit leurs retours (des dictionnaires) avec `model_validate` pour que
le reste de l'API manipule des objets Pydantic typés. Tant qu'un module ou une dépendance
manque, `IntegrationUnavailable` est levée et la route répond **503** avec un message explicite
plutôt qu'une erreur 500.

**Le bug corrigé et ce que j'ai appris :** `comptage.inference.count_video` de Hajar renvoie
un `dict`, mais `run_job` lisait `counted.total` comme un attribut d'objet. La route image
passait par `response_model`, qui validait le dict « par chance », alors que la tâche de fond
n'a pas cette validation : le job finissait en `failed` avec `'dict' object has no attribute 'total'`.
Les tests de fumée ne l'avaient pas vu car ils remplaçaient le modèle par un faux.
Deux leçons : ne jamais supposer le type de retour d'un module livré par un autre membre —
valider explicitement à la frontière avec `model_validate` — et tester le chemin réel de la
tâche de fond avec un dict, pas seulement la route synchrone.

## 4. Déploiement et intégration continue

Une seule commande depuis `projet-comptage-yolo/` (après avoir placé `yolo26n.pt` dans `ml/`
et renseigné `.env`) :

```bash
docker compose up --build
```

L'image `backend/Dockerfile` installe `backend/requirements.txt` (avec `torch` CPU pour éviter
~2 Go de CUDA inutiles sur un serveur sans GPU), puis `rag/requirements.txt` sans `pytest`.
`docker-compose.yml` monte le modèle, le corpus et le registre du RAG, et règle
`QDRANT_URL=http://qdrant:6333` pour que l'API atteigne Qdrant dans le réseau Docker.

La CI (`.github/workflows/projet.yml`) lance trois jobs sur chaque PR : `backend` (pytest +
ruff), `frontend` (lint, typecheck, tests, build, Playwright) et `ml` (pytest).

## 5. Captures à insérer

À réaliser en local puis déposer dans `backend/rapport/images/` :

- `docs-openapi.png` : écran `http://localhost:8000/docs` (routes et schémas) ;
- `401.png` : réponse 401 à `GET /v1/me` sans jeton ;
- `429.png` : réponse 429 après 60 appels en une minute ;
- `docker-compose-ps.png` : sortie de `docker compose ps` (api, web, qdrant, mlflow).
