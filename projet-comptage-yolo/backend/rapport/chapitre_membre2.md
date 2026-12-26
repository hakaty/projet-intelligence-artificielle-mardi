# Chapitre 2. Description de l'architecture et conception

*Chapitre du Membre 2 (Malak Azalim) — API, sécurité, conteneurs et déploiement.*
*Base : `backend/`, `docker-compose.yml`, `.github/workflows/projet.yml`, `DEPLOYMENT.md`, `api-tests/`.*

## 2.0 Introduction

Ce chapitre présente l'architecture d'ensemble du système et la conception du backend :
comment l'interface, l'API FastAPI, les modules de comptage et de RAG, le stockage et les
services MLOps sont articulés, puis les modèles de données, les choix techniques et les
contrats qui ont permis aux quatre membres de travailler en parallèle. Les écarts avec le
cahier des charges sont signalés au fil du texte et repris au chapitre 3.

## 2.1 Description : architecture générale

L'architecture suit le principe posé au § 5 du cahier des charges : l'interface n'appelle
jamais directement le modèle ni le RAG, et l'API est le seul point d'entrée des données.
En production (`docker-compose.yml`), le navigateur charge l'interface React servie par
nginx sur le port 3000 et adresse toutes ses requêtes à l'URL relative `/api` ; nginx
retire ce préfixe et proxyfie vers `http://api:8000` (`frontend/nginx.conf:36-45`). En
développement, le serveur Vite applique la même règle (`frontend/vite.config.ts:36-45`).
Cette originalité supprime le besoin de CORS côté navigateur : le jeton JWT reste en
mémoire dans React et transite sur la même origine.

**Figure 1 : Architecture générale du système** (`images/figure1-architecture-generale.svg`)

L'API FastAPI (`backend/app/api/main.py`, `routes.py`) est le seul service qui accède à
la base SQLite, au volume de fichiers et aux modules des autres membres. Le pont
`backend/app/integrations.py` importe à la demande `ml/comptage/inference.py` (Membre 1)
et `rag/assistant/*.py` (Membre 4) ; tant qu'un module ou une dépendance manque, la route
répond **503** avec un message explicite au lieu d'une erreur 500. Les données sont
réparties en quatre ressources : la base SQLite (4 tables, `app/db.py`), le volume nommé
`media` (médias téléversés, vidéos annotées, fichier `app.db`), la collection Qdrant
(index du corpus RAG, `http://qdrant:6333` dans le réseau Docker) et le registre MLflow
qui fournit le modèle `yolo26n.pt` monté en lecture seule dans le conteneur API.

| Couche | Service / composant | Rôle |
|---|---|---|
| Présentation | `web` : Vite + React 19 + nginx | 15 écrans, proxy `/api`, jeton en mémoire |
| Sécurité | `app/api/security.py`, `ratelimit.py` | JWT HS256, bcrypt, rôles, 60 req/min/IP |
| API | `app/api/main.py`, `routes.py`, `schemas.py` | 24 endpoints, Pydantic, OpenAPI `/docs` |
| Orchestration | `BackgroundTasks` (`run_job`, `purge_expired`) | Comptage vidéo asynchrone, purge 24 h |
| Intégration | `app/integrations.py` | Pont vers `ml/` et `rag/`, 503 propre |
| Persistance | SQLite + volume `media` | 4 tables, fichiers, vidéos annotées |
| MLOps / RAG | MLflow (`5000`), Qdrant (`6333`) | Modèle « Production », corpus indexé |

*Tableau 1 : Rôle de chaque bloc de l'architecture.*

## 2.2 Conception : modèle de données, choix techniques et contrats

### 2.2.1 Diagramme de classes

Le cahier des charges (§ 5.2) décrivait 13 classes et 2 énumérations, dont plusieurs
entités de conception (`ModelVersion`, `RagQuery`, `Source`, `CorpusDocument`,
`TrafficCamera`). L'implémentation retenue est volontairement plus sobre : seules les
quatre entités réellement persistantes sont des classes SQLAlchemy, les autres
fonctionnalités étant portées par les modules `ml/`, `rag/` ou par des services externes.
Les énumérations `Role` et `JobStatus` sont définies dans `app/api/schemas.py`.

**Figure 2 : Diagramme de classes du backend** (`images/figure2-classes.svg`)

### 2.2.2 Modèle de données

La base est un fichier SQLite unique (`DATABASE_URL`, par défaut `backend/data/app.db`).
`Base.metadata.create_all()` crée les tables manquantes, puis `_migrer()` (`app/db.py`)
met à jour un schéma hérité d'une version précédente : ajout de `users.active` avec
conversion `disabled = 1` → `active = 0`, suppression de `users.disabled`, ajout de
`count_results.extras` et `annotated_path`. Cette migration est exécutée à chaque
démarrage de l'API, ce qui permet de mettre à jour une installation sans effacer le volume
`media`.

| Table | Colonnes | Liens et contraintes |
|---|---|---|
| `users` | `id`, `email` (255), `hashed_password` (100), `role` (20), `active` (bool), `created_at` | `email` unique indexé ; `active` par défaut `True` |
| `media_files` | `id`, `owner_id`, `path` (500), `kind` (10), `created_at` | `owner_id` → `users.id` (indexé) ; `created_at` indexé |
| `counting_jobs` | `id` (UUID 36), `owner_id`, `media_id`, `status` (20), `progress` (float), `model_version` (50), `error` (500), `created_at`, `updated_at` | `owner_id` → `users.id`, `media_id` → `media_files.id` (nullable) ; `status` et `created_at` indexés |
| `count_results` | `id`, `job_id`, `total`, `by_class` (1000), `by_direction` (1000), `extras` (8000), `annotated_path` (500) | `job_id` → `counting_jobs.id`, **unique** (0..1 résultat par job) ; `by_class`, `by_direction`, `extras` en JSON texte |

*Tableau 2 : Tables SQLite et relations (source : `backend/app/db.py`).*

Le champ `extras` stocke en JSON les détails optionnels renvoyés par le Membre 1 :
`by_class_direction`, `passages`, `duration_s`, `processing_s`, `speed_kmh`
(`EXTRA_KEYS` dans `routes.py`). `annotated_path` pointe vers le fichier `.annote.mp4`
du volume ; `GET /v1/jobs/{id}/video` ne renvoie une URL (`annotated_video_url`) que si
ce fichier existe encore sur le disque. La purge (`app/purge.py`) supprime les jobs de
plus de 24 h, leurs fichiers et leurs résultats, au démarrage et après chaque envoi de
vidéo.

### 2.2.3 Choix techniques et écarts avec le cahier

Le tableau 3 résume les choix retenus, les alternatives envisagées et les raisons, en
suivant le § 5.1 du cahier et les choix FE/BE de l'équipe.

| Couche | Outil retenu | Alternative | Raison du choix |
|---|---|---|---|
| API | FastAPI 0.141.1 + Uvicorn 0.54.0 | Flask | OpenAPI et validation Pydantic automatiques, async natif pour `BackgroundTasks` |
| Sécurité | `PyJWT` 2.8.0 + `bcrypt` 5.1.0 | `python-jose` (§ 5.1) | `PyJWT` déjà disponible et suffisant pour HS256 ; bcrypt imposé par le cahier |
| Limitation de débit | compteur glissant en mémoire (`ratelimit.py`) | `slowapi` (§ 5.1), Redis | Zéro dépendance supplémentaire ;Redis remplacera le dict en multi-workers |
| Base | SQLite (SQLAlchemy 2.0.45) | PostgreSQL | Une seule base, un seul fichier, zéro configuration ; ORM prêt pour PostgreSQL |
| Traitement long | `BackgroundTasks` FastAPI | Celery + Redis | Suffisant pour un déploiement mono-instance, sans broker à administrer |
| Contrats | Pydantic v2 (`schemas.py`) | dictionnaires libres | Validation aux frontières et `/docs` généré depuis le code |
| Tests API | pytest + TestClient + Bruno | Postman / Newman | Bruno open source, collections `.bru` versionnées, sans compte cloud (§ 6.4) |
| Conteneurs | Docker Compose (4 services) | déploiement manuel | `docker compose up` lance tout le système (cible § 4) |
| CI | GitHub Actions (`projet.yml`) | GitLab CI | Hébergement du dépôt, 3 jobs sur chaque PR |

*Tableau 3 : Choix techniques, alternatives et justifications.*

Les écarts assumés avec le cahier sont les suivants : `PyJWT` au lieu de `python-jose`,
limitation de débit maison au lieu de `slowapi`, absence de CORS (le proxy `/api` rend la
requête same-origin), pas d'entité `ModelVersion` ni `RagQuery` en base (le modèle est
suivi dans MLflow, les réponses RAG ne sont pas persistées), LLM via API Groq au lieu
d'Ollama local (Mehdi, trop lent sur CPU) et service 511NY devenu inaccessible le
25/12/2026 (Mehdi, 503 propre + plan B). Ces écarts sont repris dans l'évaluation du
chapitre 3.

### 2.2.4 Contrats entre les modules

Trois fichiers ont joué le rôle de contrat entre les quatre membres :

- `backend/app/api/schemas.py` : 15 modèles Pydantic et 2 énumérations (`Role`,
  `JobStatus`), dont `DetectionOut`, `CountOut`, `JobOut`, `RagAskOut`, `CameraOut`.
  Ils définissent les formats d'échange et alimentent `/openapi.json`.
- `backend/app/integrations.py` : unique pont vers `ml/` et `rag/`. `_call()` utilise
  `importlib.import_module`, lève `IntegrationUnavailable` sur `ImportError` (traduit en
  503 par les routes) et valide les retours avec `model_validate` pour `count_image`,
  `count_video`, `rag_ask`, `list_cameras` et `capture_camera`.
- `docs/integration-front.md` : proposition initiale du Front au sprint F09a pour les
  champs optionnels de `CountOut`. Elle est aujourd'hui historique : les routes et les
  champs proposés ont été livrés dans la PR #47 (`m2/branchement`).

Le contrat a été vérifié sur le vrai modèle : `ml/comptage/inference.py::count_video`
renvoie un `dict` et non un objet ; la validation explicite à la frontière
(`CountOut.model_validate`) a permis d'éliminer le bug décrit en section 3.5.

## 2.3 Diagramme de séquence : lancer un comptage vidéo

**Figure 3 : Séquence « lancer un comptage vidéo » (UC2)**
(`images/figure3-sequence-comptage.svg`)

La requête `POST /v1/count/video` est synchrone jusqu'à la création du job : `_save_upload`
vérifie le type MIME déclaré, la signature réelle du fichier (en-tête `ftyp` pour MP4,
`\xff\xd8\xff` pour JPEG, `\x89PNG` pour PNG) et la taille ≤ 50 Mo (422 / 413), puis
`CountingJob(pending)` et `MediaFile` sont enregistrés et l'API répond **202** avec
`job_id`. Le traitement long s'exécute ensuite dans `run_job` en tâche de fond : passage
en `running`, appel de `integrations.count_video(path, line, confidence,
annotated_path, on_progress)`, mise à jour de la progression tous les 2 % au plus
(`0,05 + 0,9 × p`), écriture de `CountResult` (chiffres, `extras` JSON, chemin de la
vidéo annotée), puis `done` ou `failed`. Pendant ce temps, l'interface interroge
`GET /v1/jobs/{id}` toutes les 2 secondes et affiche les résultats puis la vidéo annotée
via `GET /v1/jobs/{id}/video`, protégée par le même contrôle de propriétaire.

## 2.4 Conclusion du chapitre

L'architecture est centralisée sur une API FastAPI unique, sans CORS ni service de files
à administrer, avec quatre tables SQLite et un pont d'intégration explicite vers les
modules des autres membres. Les écarts au cahier (PyJWT, ratelimit en mémoire, absence
d'entités MLOps en base) sont des simplifications assumées, discutées et mesurées au
chapitre suivant.

---

# Chapitre 3. API, sécurité, conteneurs et déploiement

## 3.0 Introduction

Ce chapitre décrit la réalisation du Membre 2 : les 24 endpoints et leurs contrats
Pydantic, les mécanismes de sécurité et de validation des fichiers, la configuration
Docker et la CI, puis l'évaluation par les tests (16 tests pytest, 87 % de couverture),
la collection Bruno et les bugs d'intégration corrigés. Il se termine par les limites
encore ouvertes et les perspectives.

## 3.1 Description : architecture de l'API

**Figure 4 : Architecture interne de l'API** (`images/figure4-architecture-api.svg`)

`main.py` définit le cycle de vie (`lifespan` : `init_db()`, `seed_users()`,
`purge_expired()`) et quatre routes racines (`/health`, `/auth/token`, `/v1/me`,
`/v1/admin/users`). `routes.py` regroupe les 20 routes du routeur `v1`, toutes protégées
par la dépendance `Depends(rate_limit)`. Les dépendances `current_user` et `require_admin`
(`security.py`) sont résolues avant chaque handler ; `get_db` (`db.py`) ouvre et ferme une
session SQLAlchemy par requête. Les tâches longues passent par `BackgroundTasks`, et les
retours des modules externes sont convertis par `integrations.py`.

## 3.2 Conception : routes, schémas, sécurité et intégration

### 3.2.1 Routes exposées

| Méthode | Chemin | Accès | Réponse principale |
|---|---|---|---|
| GET | `/health` | public | 200 `HealthOut` (`status`, `version`) |
| POST | `/auth/token` | public | 200 `Token` (JWT) · 401 |
| GET | `/v1/me` | authentifié | 200 `UserOut` |
| GET | `/v1/admin/users` | admin | 200 `list[UserOut]` |
| POST | `/v1/detect/image` | authentifié | 200 `DetectionOut` · 422 · 413 · 503 |
| POST | `/v1/count/video` | authentifié | 202 `JobOut` · 422 · 413 |
| GET | `/v1/jobs`, `/v1/history` | authentifié (admin : tous) | 200 `JobListOut` |
| GET | `/v1/jobs/{job_id}` | propriétaire ou admin | 200 `JobOut` · 403 · 404 |
| GET | `/v1/jobs/{job_id}/video` | propriétaire ou admin | 200 `video/mp4` · 403 · 404 |
| POST | `/v1/rag/ask` | authentifié | 200 `RagAskOut` · 503 |
| GET | `/v1/cameras` | authentifié | 200 `list[CameraOut]` · 503 |
| POST | `/v1/cameras/{camera_id}/capture` | authentifié | 200 `DetectionOut` · 503 |
| POST | `/v1/rag/transcribe` | authentifié | 200 `{text, language}` · 413 · 422 · 503 |
| GET | `/v1/rag/documents` | admin | 200 `list[dict]` · 503 |
| POST | `/v1/rag/documents` | admin | 201 `dict` · 422 · 503 |
| DELETE | `/v1/rag/documents/{doc_id}` | admin | 204 · 404 · 409 · 503 |
| POST | `/v1/rag/documents/reindex` | admin | 202 `dict` · 409 · 503 |
| GET | `/v1/rag/status` | admin | 200 `dict` (état + qualité) · 503 |
| POST | `/v1/admin/purge` | admin | 200 `{"deleted": n}` |
| POST | `/v1/admin/users` | admin | 201 `UserOut` · 409 |
| PATCH | `/v1/admin/users/{user_id}` | admin | 200 `UserOut` · 404 · 409 |
| DELETE | `/v1/admin/users/{user_id}` | admin | 204 · 404 · 409 |
| POST | `/v1/admin/users/{user_id}/reset-password` | admin | 200 `{password}` · 404 · 409 |

*Tableau 4 : Les 24 endpoints de l'API (source : `main.py` et `routes.py` ; la ligne
`/v1/jobs`, `/v1/history` regroupe deux endpoints distincts).*

**Figure 5 : Documentation OpenAPI interactive sur `/docs`** (`images/docs-openapi.png`)

### 3.2.2 Schémas Pydantic

`schemas.py` regroupe 15 modèles et 2 énumérations : `HealthOut`, `Token`, `UserCreate`
(`email` ≥ 5 caractères, `password` ≥ 8), `UserOut`, `UserPatch`, `DetectionBox`
(`confidence` entre 0 et 1), `DetectionOut`, `CountOut` (total, `by_class`,
`by_direction` + 5 champs optionnels et `annotated_video_url`), `JobOut`
(`progress` entre 0 et 1), `JobListOut`, `RagAskIn` (`question` ≥ 3, `top_k` 1–20),
`SourceOut`, `RagAskOut`, `CameraOut`, `CameraCaptureIn` (`duration_seconds` 10–60).
Ces schémas sont la source unique de `/openapi.json` et du client TypeScript du Front.

### 3.2.3 Sécurité

- **Mots de passe et comptes** : hachage bcrypt avec sel (`hash_password` /
  `verify_password`). Les comptes de démonstration (`user@exemple.ma`,
  `admin@exemple.ma`) ne sont créés que si `DEMO_PASSWORD` est défini (`seed_users`).
  Un compte inactif ne peut ni se connecter ni utiliser un jeton existant (`authenticate`,
  `current_user`).
- **Authentification et autorisation** : JWT signé en HS256 avec `sub`, `role`, `exp`
  (durée `ACCESS_TOKEN_MINUTES = 30`). Jeton absent, invalide ou expiré → **401** ;
  rôle insuffisant → **403**. `require_admin` protège les routes Corpus, comptes,
  réindexation et purge.
- **Protections des comptes** : un administrateur ne peut pas agir sur son propre compte
  (PATCH, DELETE, `reset-password` → **409**) et le dernier administrateur actif ne peut
  être ni supprimé, ni désactivé, ni rétrogradé (**409**, `_protect_last_admin`).
  `reset-password` génère un mot de passe temporaire (`secrets.token_urlsafe(12)`)
  renvoyé une seule fois.
- **Limitation de débit** : `ratelimit.py` autorise 60 requêtes par minute et par IP sur
  toutes les routes `/v1`, sinon **429**. Le compteur glissant est un dict en mémoire :
  il protège une instance unique et serait remplacé par Redis en déploiement multi-workers.
- **Validation des fichiers** : `_save_upload` vérifie le couple extension/type MIME
  déclaré (`video/mp4`, `image/jpeg`, `image/png`), la signature des octets (`ftyp`,
  `\xff\xd8\xff`, `\x89PNG`) et la taille ≤ 50 Mo (**422** / **413**). Pour la
  transcription, `/v1/rag/transcribe` exige un type `audio/*`, plafonne à 5 Mo (**413**)
  et le module `rag/assistant/voice.py` refuse un audio de plus de 30 s (**422**) ; le
  fichier temporaire est supprimé dans un `finally`. La durée vidéo ≤ 2 min est vérifiée
  côté navigateur (`frontend/src/lib/media-validation.ts`), pas côté serveur : c'est un
  écart au § 4 assumé et détaillé en 3.5.
- **Secrets** : `JWT_SECRET`, `DEMO_PASSWORD`, `NY511_API_KEY`, `LLM_API_KEY`,
  `LLM_BASE_URL`, `LLM_MODEL` et `DATABASE_URL` sont lus depuis l'environnement ; `.env`
  est ignoré par Git et `.env.example` ne contient aucune valeur réelle. En production,
  `JWT_SECRET` doit obligatoirement être positionné (la valeur de repli de développement
  ne doit jamais être conservée).

### 3.2.4 Intégration des modules

`integrations.py` est le seul point de couplage avec `ml/` et `rag/`. `_call()` charge le
module à la demande avec `importlib.import_module` : une absence de module ou de
dépendance lève `IntegrationUnavailable`, convertie en **503** avec un message explicite
par les routes. Les retours de `count_image`, `count_video`, `rag_ask`,
`list_cameras` et `capture_camera` sont validés avec `model_validate`, ce qui garantit
que le reste de l'API manipule toujours des objets Pydantic typés, quel que soit le type
(`dict` ou objet) renvoyé par le module livré.

## 3.3 Configuration et lancement

Cette section constitue l'élément « configuration » au niveau global du rapport.

**Environnement et versions.** Développement sur poste CPU (aucun GPU nécessaire, `torch`
installé depuis l'index CPU PyTorch), Docker Engine + Compose v2, Python **3.11**
(`python:3.11-slim` et CI `setup-python`), Node **20** (CI et build du front), FastAPI
**0.141.1**, Uvicorn **0.54.0**, SQLAlchemy **2.0.45**, bcrypt **5.1.0**, PyJWT **2.8.0**,
pytest **9.1.1**, pytest-cov **6.0.0**, ruff, Chrome/Chromium pour Playwright.

| Variable | Rôle |
|---|---|
| `JWT_SECRET` | Signature HS256 des jetons |
| `DEMO_PASSWORD` | Mot de passe initial des comptes de démonstration (optionnel) |
| `DATABASE_URL` | URL SQLite (défaut `sqlite:///./backend/data/app.db`) |
| `QDRANT_URL` | Adresse Qdrant (`http://qdrant:6333` dans Compose) |
| `RAG_DATA_DIR` | Données du RAG montées en volume |
| `MODELE_LOCAL` | Chemin du modèle dans le conteneur API |
| `NY511_API_KEY` | Clé de l'API externe 511NY |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Configuration du LLM de l'assistant |

*Tableau 5 : Variables d'environnement (noms et rôle uniquement, aucune valeur).*

**Paramètres retenus.** Jeton JWT : 30 min ; limite de débit : 60 requêtes / 60 s / IP ;
fichiers : 50 Mo (image/vidéo), 5 Mo et 30 s (audio), `client_max_body_size 60m` dans
nginx pour l'enveloppe multipart ; rétention des médias : 24 h (`RETENTION_HOURS`) ;
progression vidéo : au moins 2 % entre deux écritures en base.

**Conteneurs.** `backend/Dockerfile` part de `python:3.11-slim`, installe
`backend/requirements.txt` (torch CPU) puis `rag/requirements.txt` sans `pytest`,
copie `backend/app`, `ml/comptage` et `rag/assistant`, définit `PYTHONPATH` et
`MODELE_LOCAL`, crée l'utilisateur non-root `appuser` (UID 10001), rend `/srv`
accessible en écriture et déclare un `HEALTHCHECK` sur `/health`.
`frontend/Dockerfile` compile avec Node 20 puis sert `dist/` avec `nginx:alpine` et le
proxy `/api`. `docker-compose.yml` lance `api` (8000), `web` (3000), `mlflow` (5000) et
`qdrant` (6333), avec les volumes `media` et `qdrant`, le modèle en lecture seule et le
corpus RAG montés.

**Installation pas à pas** (détaillée dans `DEPLOYMENT.md`, livrable L7) : copier
`.env.example` vers `.env`, placer `ml/yolo26n.pt`, lancer
`docker compose up -d --build`, vérifier `docker compose ps` (`api ... (healthy)`),
`curl -fsS http://localhost:8000/health` puis le test de fumée sur une image de
référence. Une base créée par l'ancienne version est migrée automatiquement au
démarrage : aucun effacement du volume `media` n'est nécessaire.

## 3.4 Réalisation : CI et déploiement

La CI (`.github/workflows/projet.yml`) se déclenche sur chaque PR touchant
`projet-comptage-yolo/**` et lance trois jobs :

- `backend` : installation de `backend/requirements.txt`, `ruff check app tests`
  (**bloquant** depuis la correction de la CI), `pytest tests --cov=app
  --cov-report=term-missing` ;
- `frontend` : `npm ci`, lint, typecheck, `test:coverage`, build, Playwright (rapports
  archivés en artefacts) ;
- `ml` : `pytest`, avec un repli documenté qui désélectionne 3 tests dépendant du
  téléchargement de `yolo26n.pt` si le réseau du runner le bloque.

`.github/CODEOWNERS` demande automatiquement la relecture du responsable de chaque
dossier, et la règle `protection-main` du dépôt interdit le push direct sur `main`.

**État du déploiement.** La procédure complète (push, build, secrets sur le serveur,
`/health`, test de fumée, retour arrière par tag précédent) est écrite dans
`DEPLOYMENT.md`. **Aucune URL de démonstration en ligne n'est disponible** : aucun
hébergement cloud n'a été attribué au projet ; la démonstration se fait localement avec
`docker compose up --build`, et la procédure permet un déploiement sur VM en quelques
minutes. La capture `docker-compose-ps.png` (sortie de `docker compose ps`) sera ajoutée
après le lancement de la pile sur la machine de démonstration.

**Branchement réalisé dans la PR #47 :** résultats détaillés (`extras`, `passages`,
`speed_kmh`), vidéo annotée protégée, transcription vocale, gestion du corpus RAG,
création/modification/réinitialisation des comptes, et migration des anciennes bases.

## 3.5 Évaluation et interprétation des résultats

### 3.5.1 Tests automatisés et couverture

`PYTHONPATH=.:../ml:../rag python -m pytest` exécute **16 tests** (9 dans `test_api.py`,
6 dans `test_branchement.py`, 1 dans `test_migration.py` — nombre vérifié sur la branche
`m2/branchement` avec `rag/` installé) et **87 % de couverture** du package `app`
(`pytest-cov`, cible ≥ 70 % du § 4 **atteinte**). `ruff check .` passe sans avertissement.

| Famille | Cas couverts | Où |
|---|---|---|
| Nominal | `/health`, `202` vidéo, `done`, extras, vidéo annotée, transcription, corpus, comptes | `test_api.py`, `test_branchement.py` |
| 401 / 403 | mot de passe faux, route sans jeton, utilisateur sur route admin, vidéo d'un autre compte | `test_api.py`, `test_branchement.py` |
| 404 / 409 | job ou document introuvable, vidéo purgée, compte propre, dernier admin, email déjà pris | `test_branchement.py` |
| 413 / 422 | fichier > 50 Mo, audio > 5 Mo, extension/MIME/signature invalide, `line`, `confidence`, audio non `audio/*` | `test_api.py`, `test_branchement.py` |
| 429 | 61ᵉ requête sur `/v1` (limite réduite dans le test) | `test_api.py` |
| 503 | module `rag` ou `comptage` absent, transcription sans `assistant.voice` | `test_api.py`, `test_branchement.py` |
| Migration | base « ancienne » (`users.disabled`, sans `extras`) → `init_db()` → création de compte, compte désactivé conservé | `test_migration.py` |

*Tableau 6 : Couverture des cas de tests du backend.*

Deux points de méthode méritent d'être interprétés. D'une part, le test
`test_transcription_module_absent_503` simule l'absence de `assistant.voice` via
`monkeypatch.setitem(sys.modules, "assistant.voice", None)` : contrairement au
remplacement de `builtins.__import__`, cette technique fonctionne avec
`importlib.import_module` et rend le test indépendant de l'installation de `rag/`.
D'autre part, le test de migration crée une base SQLite au schéma de la version
précédente, appelle `init_db()` puis vérifie que l'ancien compte désactivé reste inactif
(`active = 0`) et qu'un nouveau compte s'insère sans erreur `NOT NULL` : sans ce test,
la CI (qui part toujours d'une base vide) ne détectait pas la panne sur un volume
`media` déjà existant.

### 3.5.2 Tests manuels : collection Bruno

La collection `api-tests/` (livrable L4) contient 8 requêtes `.bru` versionnées :
connexion, profil, détection image, envoi d'une vidéo de référence, suivi du job,
question au RAG, cas 401 et cas 413. Les jetons et `job_id` sont transmis entre les
requêtes par `bru.setVar`, sans aucun secret dans les fichiers suivis par Git ;
`demoPassword` reste vide dans `environments/local.bru`. Exécution :
`npx @usebruno/cli run api-tests --env local` une fois la pile Docker lancée (le cas 413
nécessite un fichier local > 50 Mo créé à la main, ignoré par Git).

**Figure 6 : Réponse 401 sans jeton** (`images/401.png`) — le message
« Not authenticated » confirme que la dépendance `current_user` rejette la requête avant
tout accès aux données.

**Figure 7 : Réponse 401 avec jeton invalide** (`images/401-jeton-invalide.png`) —
`jwt.decode` lève `PyJWTError`, traduit en « Jeton invalide ou expiré » avec
`WWW-Authenticate: Bearer`.

**Figure 8 : Réponse 429 après dépassement de la limite** (`images/429.png`) —
« Trop de requêtes, réessayez dans une minute » : la limite de 60 requêtes/min/IP
s'applique bien au routeur `/v1` et protège les endpoints coûteux.

### 3.5.3 Bugs d'intégration et apprentissages

**Bug 1 — dict lu comme objet.** `comptage.inference.count_video` (Membre 1) renvoie un
`dict`, mais `run_job` lisait `counted.total` comme un attribut. La route image passait
par `response_model`, qui validait le dict « par chance », alors que la tâche de fond
n'avait pas cette validation : le job vidéo finissait en `failed` avec
`'dict' object has no attribute 'total'`. Les tests de fumée utilisaient un faux
module Python et ne l'avaient pas vu. Correction : `CountOut.model_validate` dans
`integrations.py`, complétée par `test_run_job_accepte_le_dict_du_membre_1`.
*Leçon :* valider explicitement le type de retour d'un module livré par un autre membre
à la frontière, et tester le chemin réel de la tâche de fond avec un `dict`.

**Bug 2 — migration d'une ancienne base.** La PR #47 a remplacé `users.disabled` par
`users.active` et ajouté `extras` et `annotated_path` à `count_results`.
`create_all()` ne modifie jamais une table existante : avec une base créée par
l'ancienne version, créer un compte échouait avec `NOT NULL constraint failed:
users.disabled` et lire un job avec `no such column: count_results.extras`. Correction :
`_migrer()` dans `app/db.py` (suppression de `disabled`, conversion des comptes
désactivés, ajout des colonnes manquantes) et `test_migration.py`.
*Leçon :* tester l'API avec une base « ancienne » en plus d'une base neuve, et ne jamais
supposer que la CI (base vide) couvre la mise à jour d'un volume persistant.

### 3.5.4 Interprétation des écarts avec le cahier (§ 4)

| Exigence § 4 | État | Interprétation |
|---|---|---|
| Couverture API ≥ 70 % | **Atteinte** : 87 % | Mesurée par `pytest-cov` dans la CI |
| `docker compose up` | **Atteinte** | 4 services, healthcheck API, migration au démarrage |
| Secrets hors du code | **Atteinte** | `.env` ignoré, `.env.example` sans valeur, aucun secret dans `api-tests/` |
| Authentification JWT + HTTPS | **Partielle** | JWT + bcrypt en place ; HTTPS en production non configuré (nginx HTTP) : à placer derrière un reverse proxy TLS |
| Validation des fichiers (MIME, 50 Mo, 2 min) | **Partielle** | MIME + signature + 50 Mo vérifiés côté serveur ; durée 2 min vérifiée côté navigateur uniquement |
| Limitation de débit | **Atteinte** | 60 req/min/IP sur `/v1` (cible « ex. 30/min ») ; compteur en mémoire, à migrer vers Redis si multi-workers |
| Journalisation structurée | **Non atteinte** | Seuls les logs HTTP d'Uvicorn, sans donnée personnelle ; à ajouter avec un middleware de corrélation |
| Déploiement en ligne + `DEPLOYMENT.md` | **Partielle** | `DEPLOYMENT.md` livré ; pas d'URL en ligne faute d'hébergement attribué |

*Tableau 7 : Conformité aux exigences non fonctionnelles du § 4 concernant le backend.*

Ces écarts sont volontairement explicites : la confidentialité est préservée (aucun
secret exposé, médias purgés après 24 h, pas de visages ni de plaques conservés), et les
deux points non atteints (HTTPS, logs structurés) sont de l'ordre de la mise en
production plutôt que du fonctionnel.

## 3.6 Limites et perspectives

- Le compteur de débit en mémoire ne mutualise pas plusieurs workers Uvicorn : passer à
  Redis avant un déploiement répliqué.
- La durée maximale des vidéos (2 min) n'est pas contrôlée côté serveur ; l'ajouter
  lors décodage de la vidéo dans le pipeline fermerait totalement l'écart au § 4.
- Pas de journalisation structurée ni de HTTPS dans la pile Compose actuelle ; un
  middleware de logs (requête, durée, version du modèle) et un reverse proxy TLS sont
  les prochaines étapes de mise en production.
- Le conteneur `web` (`nginx:alpine`, port 80) démarre encore en root, contrairement à
  l'API qui utilise `appuser` ; le passage en non-root nécessite de déplacer nginx sur
  un port > 1024 et d'adapter `docker-compose.yml` (fichiers du Membre 3).
- Aucune URL de démonstration en ligne et capture `docker-compose-ps.png` encore à
  ajouter ; la procédure de `DEPLOYMENT.md` permet de lever les deux dès qu'un serveur
  et une machine de démonstration sont disponibles.

## 3.7 Conclusion du chapitre

L'API livrée couvre les 24 endpoints du projet, la sécurité JWT/bcrypt, la validation des
fichiers, la limitation de débit, la migration des anciennes bases et le déploiement par
`docker compose up`, avec 16 tests pytest, 87 % de couverture, `ruff` vert, une collection
Bruno et un `DEPLOYMENT.md`. Les limites restantes (HTTPS, logs structurés, durée vidéo
côté serveur, débit distribué et URL en ligne) sont identifiées et documentées pour la
mise en production.

## Sources

- Cahier des charges du projet, `docs/cahier-des-charges/Cahier-des-charges-Comptage-YOLO.md` (§ 4, 5, 6.2, 6.4, 6.5, 6.7, 8.1), consulté le 26/12/2026.
- Documentation FastAPI, https://fastapi.tiangolo.com/ , consultée le 26/12/2026.
- Documentation SQLAlchemy, https://docs.sqlalchemy.org/ , consultée le 26/12/2026.
- Documentation Pydantic, https://docs.pydantic.dev/ , consultée le 26/12/2026.
- Documentation PyJWT, https://pyjwt.readthedocs.io/ , consultée le 26/12/2026.
- Documentation bcrypt (Python), https://github.com/pyca/bcrypt/ , consultée le 26/12/2026.
- Documentation Bruno (CLI et collections `.bru`), https://docs.usebruno.com/ , consultée le 26/12/2026.
- Documentation Docker Compose, https://docs.docker.com/compose/ , consultée le 26/12/2026.
- Documentation GitHub Actions, https://docs.github.com/en/actions , consultée le 26/12/2026.
