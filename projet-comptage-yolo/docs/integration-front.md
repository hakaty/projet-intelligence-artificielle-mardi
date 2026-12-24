# Proposition d'intégration — champs optionnels de `JobOut.result`

Rédigé par le Front (Membre 3) pour Hajar (Membre 1, modèle) et Malak (Membre 2, API).
Ne modifie ni `backend/`, ni `ml/` : c'est une proposition, à valider avant tout
changement de `backend/app/api/schemas.py`.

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
