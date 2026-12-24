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

## Statut

Proposition seulement : `backend/app/api/schemas.py` et `ml/comptage/inference.py` ne
sont pas modifiés par cette tâche. Le front simule les deux cas (voir
`src/api/mock/data.ts` : `mock-job-carrefour-maarif` pour le format actuel,
`mock-job-complet-demo` pour le format complet proposé ci-dessus) et bascule
automatiquement sur le format réel dès que l'API les renverra.
