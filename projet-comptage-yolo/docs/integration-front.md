# Proposition d'intégration — champs optionnels de `JobOut.result`

Rédigé par le Front (Membre 3) pour Hajar (Membre 1, modèle) et Malak (Membre 2, API).
Ne modifie ni `backend/`, ni `ml/` : c'est une proposition, à valider avant tout
changement de `backend/app/api/schemas.py`.

## État au F09b : routes réelles branchées

Les routes listées plus bas comme « à exposer » sont maintenant livrées par Malak et appelées
par le front (données simulées uniquement si `VITE_USE_MOCKS=true`) : comptes
(`/v1/admin/users`, `reset-password`), corpus (`/v1/rag/documents`, `reindex`),
`/v1/rag/transcribe` et vidéo annotée (`/v1/jobs/{id}/video`, téléchargée avec le jeton).

- `GET /v1/rag/status` renvoie `state`, `processed`, `total`, `step`, `error`,
  `corpus_version`, `last_indexed_at` et `quality` (`recall_at_5`, `mrr`, `faithfulness`,
  `relevancy`, `abstention_threshold`) ; il n'y a pas de route `/v1/rag/quality` séparée.
- Sans équivalent dans l'API : nom complet, dates et nombre d'analyses des comptes,
  abstentions correctes, `GET /v1/admin/status`.

Les sections suivantes sont conservées comme historique des propositions.

## État au F09a : ce qui est livré, ce qui reste à Malak

**Livré par Hajar** (`ml/comptage/inference.py::count_video`, lecture seule) : le dict
renvoyé contient maintenant `by_class_direction`, `passages`, `duration_s`,
`processing_s` et `speed_kmh` (si calibré) — exactement le format proposé plus bas
(« Champs proposés (tous optionnels, ajoutés à `CountOut`) »). Vidéo annotée disponible
(le chemin, pas l'URL servie par l'API) et avancement (`on_progress`). Côté front : lu
par `src/api/result-extras.ts::parseResultExtras`, testé avec un exemple réel de sortie
dans `src/test/result-extras.test.ts`.

**Livré par Mehdi** (`rag/assistant/corpus_admin.py`, lecture seule) : `list_documents()`
renvoie `{id, name, source, passages, added_at, status, error}` avec
`status: "indexed" | "pending" | "running" | "error"` — proche mais pas identique au
format déjà utilisé par le front (`title`, `status: "indexe" | "a_indexer" | "en_cours" |
"erreur"`, voir « Routes du corpus RAG » mis à jour plus bas). `status()` (avancement
réindexation) et `quality()` (RAGAS) existent aussi. Côté front : les deux formats sont
acceptés par `src/api/adapters/corpus.ts::adaptRagDocuments`, déjà branché dans
`src/api/admin.ts::fetchRagDocuments` (encore sur mock tant que la route n'existe pas),
testé pour les deux formats dans `src/test/corpus-adapter.test.ts`.

**Reste à exposer par Malak** (`backend/`, PR en attente — aucune de ces routes
n'existe encore, tout reste donc en données simulées) :
- `GET /v1/count/video` (et `/v1/detect/image` si pertinent) : ajouter les champs
  ci-dessus à `CountOut` (« Champs proposés », plus bas dans cette section).
- `GET/POST /v1/rag/documents`, `DELETE /v1/rag/documents/{id}`,
  `POST /v1/rag/documents/reindex` : brancher sur les fonctions déjà prêtes de
  `corpus_admin.py` (« Routes du corpus RAG », bloc Administration F07).
- `GET /v1/rag/status` (avancement réindexation) et `GET /v1/rag/quality` (RAGAS) :
  brancher sur `corpus_admin.status()`/`quality()`.
- `GET/POST/PATCH/DELETE /v1/admin/users` (« Routes de gestion des comptes », bloc
  Administration F07) et `GET /v1/admin/status` (« Route de supervision », même bloc) :
  encore à définir côté API, rien de prêt côté Hajar/Mehdi à brancher pour celles-ci.

## Constat

`ml/comptage/video.py::count_video` calcule déjà un `ResultatComptage` bien plus riche
que ce qu'expose `POST /v1/count/video` aujourd'hui :

```python
@dataclass
class ResultatComptage:
    total: int
    par_classe: dict[str, int]
    par_sens: dict[str, int]
    detail: dict[str, dict[str, int]]      # {classe: {sens_1, sens_2}}
    passages: list[dict]                   # [{temps_s, id, classe, sens, vitesse_kmh?}]
    images_traitees: int
    duree_traitement_s: float
    images_par_seconde: float
    video_annotee: str | None
    modele: str
```

`ml/comptage/inference.py::count_video` (le pont vers l'API) ne garde que
`total`, `by_class`, `by_direction` — le reste est jeté. Le front (écran Résultats,
F04) voudrait afficher le détail par classe et par sens, la courbe des passages dans le
temps, la vidéo annotée et, si calculée (BE14), la vitesse estimée.

## Champs proposés (tous optionnels, ajoutés à `CountOut`)

| Champ | Type | Vient de (ml) | Exemple |
|---|---|---|---|
| `by_class_direction` | `dict[str, {"in": int, "out": int}]` | `detail` (classes traduites en anglais comme `by_class`, sens `sens_1→in`/`sens_2→out` comme `by_direction`) | `{"car": {"in": 70, "out": 58}, ...}` |
| `passages` | `list[{"t_s": float, "label": str, "direction": "in"\|"out"}]` | `passages` (renommé `temps_s→t_s`, `classe→label` en anglais, `sens→direction`) | `{"t_s": 12.4, "label": "car", "direction": "in"}` |
| `duration_s` | `float` | durée de la vidéo (`images_traitees / images_par_seconde`, ou lue via `lire_infos`) | `94.0` |
| `processing_s` | `float` | `duree_traitement_s` | `41.2` |
| `annotated_video_url` | `str` (URL) | `video_annotee`, servi statiquement par l'API | `"/media/7f3a2c-annotated.mp4"` |
| `speed_kmh` | `dict[str, float]` | médiane de `passages[].vitesse_kmh` par classe (BE14, optionnel côté `ml`) | `{"car": 41.0, ...}` |

Exemple complet de `JobOut.result` avec ces champs :

```json
{
  "total": 176,
  "by_class": { "car": 128, "motorcycle": 31, "bus": 6, "truck": 11 },
  "by_direction": { "in": 97, "out": 79 },
  "by_class_direction": {
    "car": { "in": 70, "out": 58 },
    "motorcycle": { "in": 17, "out": 14 },
    "bus": { "in": 4, "out": 2 },
    "truck": { "in": 6, "out": 5 }
  },
  "passages": [
    { "t_s": 12.4, "label": "car", "direction": "in" },
    { "t_s": 18.9, "label": "truck", "direction": "out" }
  ],
  "duration_s": 94.0,
  "processing_s": 41.2,
  "annotated_video_url": "/media/7f3a2c-annotated.mp4",
  "speed_kmh": { "car": 41.0, "motorcycle": 38.0, "bus": 30.0, "truck": 33.0 }
}
```

## Pourquoi ce découpage

- Les noms suivent la convention déjà en place dans `CountOut` (`by_class`,
  `by_direction` : classes et sens en anglais/`in`/`out`), pour que le front n'ait
  qu'une seule table de traduction (`src/lib/classes.ts`).
- Tout est optionnel : un ancien client (ou le mock) continue de fonctionner sans rien
  changer ; le front masque proprement un champ absent (jamais de valeur inventée).
- `annotated_video_url` suppose que l'API serve `data/media/*` statiquement (à confirmer
  avec Malak : chemin, durée de vie — cohérent avec la purge 24 h déjà en place).

## Lecture défensive côté front

`src/api/types.ts` définit `CountOutExtras` (tous les champs ci-dessus, optionnels) et
`CountOutWithExtras = CountOut & CountOutExtras`. `src/api/result-extras.ts` fournit un
schéma zod `.partial().passthrough()` pour parser un résultat brut sans jamais faire
échouer l'écran si l'API renvoie un format legèrement différent de ce qui est proposé
ici.

## Statut (F04)

Proposition seulement : `backend/app/api/schemas.py` et `ml/comptage/inference.py` ne
sont pas modifiés par cette tâche. Le front simule les deux cas (voir
`src/api/mock/data.ts` : `mock-job-carrefour-maarif` pour le format actuel,
`mock-job-complet-demo` pour le format complet proposé ci-dessus) et bascule
automatiquement sur le format réel dès que l'API les renverra.

---

# Historique (F05) — champs optionnels de `JobOut`

## Constat

`GET /v1/history` renvoie `JobListOut {jobs: JobOut[]}`, avec
`JobOut = {job_id, status, progress, result, error}` — **sans date, sans nom de fichier,
sans type (vidéo/image/caméra), sans version de modèle**. Pourtant `backend/app/db.py`
garde déjà une partie de cette information :

```python
class MediaFile(Base):
    path: Mapped[str]          # le fichier est renommé "{job_id}.{ext}" : le nom
                                # d'origine n'est jamais enregistré aujourd'hui
    kind: Mapped[str]          # "video" | "image" — déjà en base, pas exposé
    created_at: Mapped[datetime]

class CountingJob(Base):
    model_version: Mapped[str | None]   # déjà en base, pas exposé
    created_at: Mapped[datetime]
    updated_at: Mapped[datetime]
```

Par ailleurs `POST /v1/detect/image` (image) et `POST /v1/cameras/{id}/capture` (caméra)
sont synchrones et ne créent ni `MediaFile` ni `CountingJob` : ces analyses
**n'apparaissent pas du tout dans l'historique aujourd'hui**, alors que la maquette
(`Historique.png`) montre des lignes Image et Caméra au même titre que les vidéos.

Enfin, `purge_expired()` (`backend/app/purge.py`) supprime aujourd'hui **toute la ligne**
`CountingJob` (et son `CountResult`) après 24 h, pas seulement le fichier vidéo : la
maquette suppose au contraire qu'une ligne « Vidéo purgée » reste visible (chiffres
conservés, vidéo supprimée). Proposition : ne supprimer que le `MediaFile` (et mettre
`media_id` à `null` ou un flag `media_purged`), garder `CountingJob` + `CountResult`.

## Champs proposés (tous optionnels, ajoutés à `JobOut`)

| Champ | Type | Vient de (db) | Exemple |
|---|---|---|---|
| `created_at` | `str` (ISO 8601) | `MediaFile.created_at` / `CountingJob.created_at` | `"2026-10-27T14:05:00Z"` |
| `finished_at` | `str` (ISO 8601) | `CountingJob.updated_at` quand `status=done` | `"2026-10-27T14:05:41Z"` |
| `original_filename` | `str` | pas encore gardé : à ajouter (colonne `MediaFile.original_name`) | `"carrefour_maarif.mp4"` |
| `kind` | `"video" \| "image" \| "camera"` | `MediaFile.kind`, étendu à `"camera"` (capture 511NY) | `"video"` |
| `model_version` | `str` | `CountingJob.model_version` | `"YOLO26n · v3"` |
| `confidence` | `float` | pas encore gardé : à ajouter sur `CountingJob` | `0.4` |
| `media_purged` | `bool` | vrai si le `MediaFile` a été supprimé par la purge 24 h | `true` |

Exemple complet d'une entrée de `GET /v1/history` avec ces champs :

```json
{
  "job_id": "7f3a2c42-...",
  "status": "done",
  "progress": 1.0,
  "result": { "total": 58, "by_class": { "car": 40 }, "by_direction": { "in": 30, "out": 28 } },
  "error": null,
  "created_at": "2026-10-25T09:31:00Z",
  "finished_at": "2026-10-25T09:31:45Z",
  "original_filename": "route_nuit.mp4",
  "kind": "video",
  "model_version": "YOLO26n · v3",
  "confidence": 0.4,
  "media_purged": true
}
```

## Pour que les analyses d'image et de caméra apparaissent dans l'historique

Proposition : faire créer un `CountingJob` (statut `done` immédiat, pas de polling)
aussi par `detect_image` et `camera_capture` dans `routes.py`, avec `kind="image"` ou
`"camera"` et le `CountResult` dérivé de `DetectionOut.counts` (pas de `by_direction`
pour une image seule : le front masque déjà cette absence, voir F04).

## Pourquoi ce découpage

- Mêmes principes qu'en F04 : noms calqués sur les champs déjà en base, tout optionnel,
  rien n'est inventé si absent.
- `original_filename` et `confidence` n'existent dans aucune colonne aujourd'hui : il
  faudrait les ajouter à `MediaFile`/`CountingJob` (migration simple, pas de rupture).

## Lecture défensive côté front

`src/api/types.ts` définit `JobOutExtras` (tous les champs ci-dessus) et
`JobOutWithExtras = JobOut & JobOutExtras`. `src/api/job-extras.ts` fournit le même
schéma zod `.partial().passthrough()` qu'en F04 (`src/api/result-extras.ts`).

## Statut (F05)

Proposition seulement : `backend/`, `ml/` non modifiés. Le front simule les deux cas
(voir `src/api/mock/data.ts` : `MOCK_JOBS` pour le format actuel sans ces champs,
`MOCK_HISTORY_COMPLET` — 42 analyses — pour le format complet proposé ci-dessus),
avec un sélecteur de dev sur `/historique` (`?mock=complet`, visible seulement si
`VITE_USE_MOCKS=true`) pour comparer les deux rendus.

---

# Assistant (F06) — micro, contexte et statistiques de recherche

Rédigé par le Front (Membre 3) pour El Mehdi (Membre 4, RAG) et Malak (Membre 2, API).
Ne modifie ni `backend/`, ni `rag/` : propositions à valider avant tout changement de
`backend/app/api/schemas.py` ou `backend/app/api/routes.py`.

## 1. Route de transcription vocale (`POST /v1/rag/transcribe`)

L'écran Assistant permet de dicter une question (maintenir le micro, 30 s max). Cette
route n'existe pas aujourd'hui (aucune route `/v1/rag/transcribe` dans `routes.py`) :
proposition, inspirée de `rag/assistant/service.py` (faster-whisper, déjà mentionné dans
la maquette `Assistant_ecoute.dc.html`).

**Entrée** : `multipart/form-data`, un seul champ `file` (webm/opus, ≤ 30 s, taille
raisonnable à borner côté serveur — proposition : 5 Mo max).

**Sortie** (`RagTranscribeOut`) :

```json
{ "text": "Est-ce qu'un bus peut s'arrêter sur une voie réservée aux taxis ?" }
```

**Comportement attendu** :
- 404 tant que la route n'existe pas (le front affiche alors « Dictée bientôt
  disponible : tapez votre question »).
- 503 si le modèle de transcription n'est pas chargé (même traitement que le reste de
  l'API : le front retombe sur les données simulées en dev, affiche le message
  d'indisponibilité en usage réel).
- Le fichier audio n'est jamais conservé après transcription (supprimé aussitôt côté
  serveur) : c'est la promesse affichée à l'utilisateur dans l'écran.

## 2. Champ `context` optionnel sur `RagAskIn`

Depuis l'écran Résultats (F04), l'utilisateur peut arriver sur l'Assistant avec un
résumé de son analyse (carte « Lié à l'analyse <fichier> »). Tant que `RagAskIn` n'a pas
de champ dédié, le front préfixe la question envoyée (`"Contexte : ... \nQuestion :
..."`) — fonctionnel, mais mélange le contexte à la question posée au modèle.

**Champ proposé**, optionnel, sur `RagAskIn` :

```python
class RagAskIn(BaseModel):
    question: str = Field(min_length=3)
    top_k: int = Field(default=5, ge=1, le=20)
    context: str | None = None  # proposé : résumé de l'analyse en cours, non obligatoire
```

Exemple de requête avec contexte :

```json
{
  "question": "Que peux-tu me dire sur les 176 véhicules comptés dans carrefour_maarif.mp4 ?",
  "top_k": 5,
  "context": "176 véhicules comptés, dont 97 dans le sens 1 (carrefour_maarif.mp4)"
}
```

## 3. Champs optionnels proposés sur `RagAskOut` et `SourceOut`

La maquette (`Assistant.dc.html`) affiche une ligne « n passages → reranker → m gardés ·
k cités » sous chaque réponse. `RagAskOut` ne porte aujourd'hui que `answer` et
`sources` : le front masque cette ligne tant que l'information n'est pas fournie (ligne
réduite à « k sources citées », déduit de `len(sources)`).

**Champs proposés**, tous optionnels, sur `RagAskOut` :

```python
class RagAskOut(BaseModel):
    answer: str
    sources: list[SourceOut]
    retrieved: int | None = None  # nb de passages retournés par la recherche hybride
    kept: int | None = None       # nb de passages gardés après le reranker
    cited: int | None = None      # nb de passages effectivement cités dans `answer`
```

Exemple complet :

```json
{
  "answer": "Le Code de la route fixe le cadre général [1]. Les restrictions relèvent d'arrêtés communaux [2].",
  "sources": [
    { "document": "Loi 52-05 · Code de la route", "article": "Art. 64", "excerpt": "...", "score": 0.82 },
    { "document": "Décret 2-10-420", "article": "Art. 12", "excerpt": "...", "score": 0.74 }
  ],
  "retrieved": 20,
  "kept": 5,
  "cited": 2
}
```

Pas de champ proposé sur `SourceOut` pour l'instant : `document`, `article`, `excerpt`,
`score` suffisent à l'affichage (numéro, titre, extrait en italique, pertinence en mono).

## 4. Retour utilisateur (pouce) — route non proposée pour l'instant

L'écran affiche des boutons pouce haut/bas sous chaque réponse, mais **leur état reste
local au navigateur** (pas de route appelée) : l'information n'est utile que si elle est
agrégée côté RAG pour améliorer le corpus/reranker, ce qui dépasse le périmètre de cette
tâche. Si Mehdi souhaite la capter, proposition minimale pour plus tard :
`POST /v1/rag/feedback {"question": str, "answer": str, "useful": bool}` (202, pas de
corps de retour).

## 5. Route d'informations sur le corpus — non branchée

L'encart « Corpus v4 » (nom, texte de description, nombre de passages indexés) est un
texte fixe du mock (`Loi 52-05 (modifiée par la loi 116-14), décret 2-10-420, guides
NARSA. 1 042 passages indexés.`), repris de la maquette. Proposition pour une route
future : `GET /v1/rag/corpus {"name": str, "version": str, "passages": int,
"documents": list[str]}` — non implémentée côté front pour l'instant (pas de contrat à
lire), signalée ici pour mémoire.

## Mock (dev et tests)

`src/api/mock/data.ts` : `MOCK_RAG_ENTRIES` reprend les deux cas de la maquette (réponse
sourcée à 2 sources, abstention) avec une recherche par mot-clé simple sur la question ;
`MOCK_TRANSCRIPTION` fournit le texte d'exemple de `Assistant_ecoute.dc.html`. `src/api/
rag.ts` simule une latence d'environ 1 s (question) / 1,2 s (transcription), cohérent
avec les indicateurs « Recherche dans les documents… » et « Transcription en cours… » de
la maquette.

## Lecture défensive côté front

`src/api/types.ts` définit `RagAskOutExtras` (`retrieved`, `kept`, `cited`) et
`RagTranscribeOut`. `src/api/rag-extras.ts` fournit le même schéma zod
`.partial().passthrough()` qu'en F04/F05 pour lire `RagAskOutExtras` sans jamais faire
échouer l'écran si l'API renvoie un format légèrement différent.

## Statut (F06)

Proposition seulement : `backend/`, `rag/` non modifiés. `POST /v1/rag/transcribe`
n'existe pas (404) : le front affiche le message d'indisponibilité en usage réel, et une
transcription d'exemple en mode mock (`VITE_USE_MOCKS=true`, y compris en tests
Playwright). `POST /v1/rag/ask` répond 503 tant que `rag/assistant/service.py` n'est pas
livré : le front retombe automatiquement sur `MOCK_RAG_ENTRIES`.

---

# Administration (F07) — comptes, corpus RAG, supervision

Rédigé par le Front (Membre 3) pour Malak (Membre 2, API/comptes/supervision) et El
Mehdi (Membre 4, corpus RAG). Ne modifie ni `backend/`, ni `rag/` : propositions à
valider avant tout changement de schéma ou de route.

## Constat

`GET /v1/admin/users` renvoie aujourd'hui `UserOut[] {id, email, role}` seulement — pas
de nom, pas de statut actif/inactif, pas de dates. Et surtout, **aucune route de
création, modification, suppression ou réinitialisation de mot de passe n'existe**
(`UserCreate {email, password, role}` est défini dans `schemas.py` mais sans route qui
l'utilise). Le corpus RAG n'a aucune route (liste, ajout, suppression, réindexation).
La supervision n'a que `GET /health` (statut + version de l'API) : rien pour la base,
MLflow, Qdrant, le modèle ou l'assistant RAG.

Les trois écrans (`/admin/comptes`, `/admin/corpus`, `/admin/supervision`) fonctionnent
donc avec des actions simulées (créer/modifier/supprimer un compte, réinitialiser un mot
de passe, gérer le corpus) appliquées en local sur le cache `@tanstack/react-query`,
toujours signalées par le bandeau « Données simulées ». Seules deux routes réelles sont
utilisées : `GET /v1/admin/users` (lecture) et `POST /v1/admin/purge` (purge réelle).

## 1. Champs optionnels proposés sur `UserOut`

```python
class UserOut(BaseModel):
    id: int
    email: str
    role: Role
    name: str | None = None
    active: bool | None = None
    created_at: str | None = None       # ISO 8601
    last_login_at: str | None = None    # ISO 8601
    analyses_count: int | None = None
```

Tous optionnels : un champ absent est affiché « — » (jamais inventé), sauf `active`
dont l'absence masque complètement le badge de statut (voir `src/pages/admin-comptes.tsx`).

## 2. Routes de gestion des comptes (proposées)

| Route | Méthode | Entrée | Sortie | Remarque |
|---|---|---|---|---|
| `/v1/admin/users` | `POST` | `UserCreate` (déjà dans `schemas.py`) | `UserOut` | mot de passe temporaire fourni par l'admin ou généré côté front |
| `/v1/admin/users/{id}` | `PATCH` | `{"email"?: str, "role"?: Role, "active"?: bool}` | `UserOut` | modification partielle |
| `/v1/admin/users/{id}` | `DELETE` | — | 204 | |
| `/v1/admin/users/{id}/reset-password` | `POST` | — | `{"password": str}` | le mot de passe temporaire n'est renvoyé qu'une fois, jamais journalisé |

Exemple `PATCH` (désactivation) :

```json
// requête
{ "active": false }
// réponse
{ "id": 201, "email": "hajar@commune-casa.ma", "role": "user", "active": false }
```

### Règles de protection (à appliquer aussi côté serveur)

Le front applique déjà ces règles (`src/lib/admin-protections.ts`), mais elles doivent
être dupliquées côté API pour rester valables si un appel direct contourne l'UI :

- un compte ne peut pas se supprimer, se désactiver, ni changer son propre rôle ;
- le dernier compte avec `role=admin` ne peut être ni supprimé, ni désactivé, ni
  rétrogradé (réponse proposée : `409 Conflict` avec un message explicite).

## 3. Routes du corpus RAG (fonctions prêtes côté Mehdi, routes encore à exposer par Malak)

`rag/assistant/corpus_admin.py` (lecture seule) a maintenant tout le nécessaire côté
Mehdi : `list_documents()`, `add_document(path, name)`, `delete_document(doc_id)`,
`reindex(attendre=False)`, `status()`, `quality()`. Il ne reste qu'à les exposer en
routes HTTP :

| Route (proposée) | Méthode | Entrée | Sortie | Appelle (Mehdi) |
|---|---|---|---|---|
| `/v1/rag/documents` | `GET` | — | `RagDocumentOut[]` (format Mehdi, ci-dessous) | `list_documents()` |
| `/v1/rag/documents` | `POST` | `multipart/form-data` (`file`) | `RagDocumentOut` (`status="pending"`) | `add_document()` |
| `/v1/rag/documents/{id}` | `DELETE` | — | 204 | `delete_document()` |
| `/v1/rag/documents/reindex` | `POST` | — | 202 (`status()` donne l'avancement) | `reindex()` |
| `/v1/rag/status` | `GET` | — | avancement réindexation (`state`, `processed`, `total`, `step`, `error`) | `status()` |
| `/v1/rag/quality` | `GET` | — | `recall_at_5`, `mrr`, `faithfulness`, `relevancy`, `abstention_threshold` | `quality()` |

Format **réel** renvoyé par `list_documents()` (différent de celui déjà utilisé par le
front — voir `src/api/adapters/corpus.ts`, qui accepte les deux) :

```python
# rag/assistant/corpus_admin.py::_public
{
    "id": str,
    "name": str,
    "source": str,
    "passages": int,
    "added_at": str,  # date ISO (YYYY-MM-DD), pas un datetime complet
    "status": Literal["indexed", "pending", "running", "error"],
    "error": str | None,
}
```

Format utilisé par le front jusqu'ici (`src/api/types.ts::RagDocumentOut`, mock) :

```python
class RagDocumentOut(BaseModel):
    id: str
    title: str
    source: str
    passages: int | None = None
    added_at: str  # ISO 8601
    status: Literal["indexe", "en_cours", "erreur", "a_indexer"]
```

Si la route livrée par Malak renvoie le format Mehdi tel quel (le plus probable,
puisque c'est déjà le format réel), `adaptRagDocuments` le convertit automatiquement
(`name→title`, `indexed→indexe`, `pending→a_indexer`, `running→en_cours`,
`error→erreur`) : rien à changer côté front le jour où la route existe.

Exemple (format Mehdi, réel) :

```json
{
  "id": "loi-52-05",
  "name": "Loi 52-05 portant Code de la route",
  "source": "narsa.ma",
  "passages": 612,
  "added_at": "2026-10-18",
  "status": "indexed",
  "error": null
}
```

## 4. Route de supervision (proposée)

```python
class ServiceStatusOut(BaseModel):
    id: str
    name: str
    state: Literal["ok", "degrade", "ko", "inconnu"]
    detail: str | None = None
    checked_at: str | None = None  # ISO 8601
```

`GET /v1/admin/status` renverrait un `ServiceStatusOut[]` pour le modèle, le service LLM
(assistant RAG), l'API 511NY et la purge 24 h (l'API elle-même reste vérifiée via
`GET /health`, déjà réel — voir `AdminSupervision.png` pour ces 5 cartes). Exemple :

```json
[
  { "id": "model", "name": "Modèle", "state": "ok", "detail": "YOLO26n · v3 · OpenVINO · chargé", "checked_at": "2026-10-27T15:31:00Z" },
  { "id": "llm", "name": "Service LLM", "state": "ok", "detail": "Mistral AI · repli Ollama prêt", "checked_at": "2026-10-27T15:31:00Z" },
  { "id": "511ny", "name": "API 511NY", "state": "degrade", "detail": "Quota 40 % · 4 appels/min sur 10 · cache 1 h", "checked_at": "2026-10-27T15:31:00Z" },
  { "id": "purge", "name": "Purge 24 h", "state": "ok", "detail": "il y a 18 min · 6 médias supprimés", "checked_at": "2026-10-27T15:31:00Z" }
]
```

Le détail de l'API 511NY (quota, appels/min, cache) et du service LLM (fournisseur,
repli) tient dans le champ libre `detail` : pas de champ structuré supplémentaire
proposé, pour rester simple à produire côté API (une chaîne déjà formatée).

**Important, propre à cet écran** : tant que cette route n'existe pas, le front
n'affiche **pas** de valeur simulée comme si elle était réelle en usage normal — un état
« En ligne » inventé pour un service de supervision serait trompeur. Il affiche
« Inconnu » (gris) sauf en mode mock explicite (`VITE_USE_MOCKS=true`, dev et tests).
C'est une exception volontaire au principe habituel « 503/réseau → mock » suivi
ailleurs dans le projet (voir `src/api/admin.ts::fetchServiceStatuses`).

## Lecture défensive côté front

`src/api/types.ts` définit `UserOutExtras`, `RagDocumentOut` et `ServiceStatusOut`.
`src/api/mock/data.ts` fournit `MOCK_ADMIN_USERS`, `MOCK_RAG_DOCUMENTS` et
`MOCK_SERVICE_STATUSES`, repris des maquettes `AdminComptes.dc.html`,
`AdminCorpus.dc.html` et `AdminSupervision.dc.html`. `src/api/admin.ts` centralise les
mutations simulées (créer/modifier/supprimer un compte, réinitialiser un mot de passe,
ajouter/supprimer/réindexer un document) sur le cache React Query, pour que l'écran se
comporte normalement même sans aucune des routes proposées ci-dessus.

## Statut (F07)

Proposition seulement : `backend/`, `rag/` non modifiés. `GET /v1/admin/users` et
`POST /v1/admin/purge` sont déjà réels et utilisés tels quels ; toutes les autres
actions (création/modification/suppression de compte, réinitialisation de mot de passe,
corpus RAG, statuts de service autres que l'API) sont simulées et clairement signalées
par le bandeau « Données simulées ».

---

# Compléments F08 — registre des modèles, journaux, qualité RAGAS

Rédigé par le Front (Membre 3) pour Hajar (Membre 1, modèle — registre MLflow) et El
Mehdi (Membre 4, qualité RAGAS). Complète la section « Administration (F07) » ci-dessus
sans rien y changer.

## 5. Registre des modèles (lecture seule, proposée)

L'écran Supervision affiche un tableau « Modèles · registre MLflow » (nom, statut,
mAP50, erreur, FPS). Aucune route ne l'expose aujourd'hui ; proposition :

```python
class ModelRegistryEntryOut(BaseModel):
    name: str
    status: Literal["Production", "Archivé"]
    map50: float | None = None
    error_rate: str | None = None   # ex. "1,9 %" — déjà formaté
    fps: float | None = None
```

`GET /v1/admin/models` → `ModelRegistryEntryOut[]`, en lecture seule (le choix du modèle
« Production » reste décidé par l'ingénieur ML dans MLflow, jamais depuis cet écran).

En mock, les valeurs reprises sont celles de la comparaison réelle des modèles
(`ml/rapport/chapitre_membre1.md`, section 3 : YOLO26n retenu en production, mAP@0.5
0,644, erreur totale moyenne 1,9 %, 10,9 images/s). Tant que la route n'existe pas, le
front affiche « — » pour ces valeurs en usage réel (jamais les chiffres du rapport
présentés comme une mesure en direct) — voir `src/pages/admin-supervision.tsx`.

## 6. Journaux d'erreurs (proposée)

```python
class ErrorLogOut(BaseModel):
    time: str        # HH:MM:SS, déjà formaté (ou ISO 8601 si préféré côté API)
    level: Literal["ERROR", "WARN", "INFO"]
    endpoint: str
    message: str
```

`GET /v1/admin/logs?level=err|warn|all` → `ErrorLogOut[]`, triés du plus récent au plus
ancien. En mock : 5 entrées reprises de la maquette (`AdminSupervision.dc.html`),
filtrables par niveau (Tout / Erreurs / Avertissements) exactement comme le ferait le
paramètre `level` proposé ci-dessus.

## 7. Qualité mesurée du RAG (RAGAS) — déjà proposée en partie (F06)

La carte « Qualité mesurée » de l'écran Corpus (Recall@5, MRR, Fidélité, Pertinence,
seuil d'abstention, taux d'abstentions correctes) n'a pas de route : proposition,
cohérente avec les statistiques de recherche déjà proposées pour `RagAskOut` (section
« Assistant (F06) ») :

```python
class RagQualityOut(BaseModel):
    recall_at_5: float | None = None
    mrr: float | None = None
    fidelity: float | None = None
    relevance: float | None = None
    abstention_threshold: float | None = None
    correct_abstentions: str | None = None  # ex. "9/10", déjà formaté
    questions_count: int | None = None
    corpus_version: str | None = None
```

`GET /v1/rag/quality` → `RagQualityOut`, calculée périodiquement par Mehdi (évaluation
RAGAS sur un jeu de questions de référence) et exposée en lecture seule. Mêmes
principes : « — » en usage réel tant que la route n'existe pas, valeurs de la maquette
seulement en mode mock.

## Statut (F08)

Proposition seulement : `backend/`, `ml/`, `rag/` non modifiés. Aucune des trois routes
ci-dessus n'existe : le front affiche les valeurs de la maquette en mode mock
(`VITE_USE_MOCKS=true`, dev et tests) et « — » en usage réel, jamais une valeur simulée
présentée comme réelle — même principe que `GET /v1/admin/status` (section 4).
