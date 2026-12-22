# Compte rendu — TP10 : MaintAI 1.0, mesuré, expliqué, documenté

**Étudiante :** EL ALAOUI Hajar  
**Groupe :** G2  
**Date :** 22/12/2026  
**Version :** MaintAI 1.0.0

---

## 1. Mise en place

Le projet MaintAI a été installé dans le dossier `TP/TP10`. Un environnement virtuel Python a été créé et les dépendances ont été installées.

Le dataset synthétique a été généré et le modèle a été entraîné.

Résultat initial de `python -m pytest` :

```text
27 failed, 106 passed, 6 warnings in 60.58s
```

Les échecs initiaux correspondent aux fonctionnalités à compléter pendant les trois sprints.

## 2. Sprint 1 : mesurer, puis choisir le seuil par le coût

### Prédiction — analyse rétrospective

Le seuil le moins cher devrait être inférieur à 0,30, car une panne non détectée coûte 10 000 DH, alors qu'une fausse alerte coûte seulement 1 500 DH.

Il est donc préférable de détecter davantage de pannes, même si cela augmente le nombre de fausses alertes.

Cette justification est formulée rétrospectivement.

### Fonctions réalisées

Les cinq fonctions suivantes ont été implémentées dans `maintai/evaluation.py`.

```python
def matrice_confusion(y_vrai, proba, seuil: float) -> dict:
    """Calculer les quatre cases de la matrice de confusion."""
    vp = fp = fn = vn = 0

    for y, p in zip(y_vrai, proba):
        if p >= seuil:
            if y == 1:
                vp += 1
            else:
                fp += 1
        else:
            if y == 1:
                fn += 1
            else:
                vn += 1

    return {
        "vp": vp,
        "fp": fp,
        "fn": fn,
        "vn": vn,
    }


def metriques(m: dict) -> dict:
    """Calculer le rappel, la précision et le F1."""
    vp = m["vp"]
    fp = m["fp"]
    fn = m["fn"]

    rappel = vp / (vp + fn) if vp + fn else 0.0
    precision = vp / (vp + fp) if vp + fp else 0.0

    f1 = (
        2 * rappel * precision / (rappel + precision)
        if rappel + precision
        else 0.0
    )

    return {
        "rappel": round(rappel, 3),
        "precision": round(precision, 3),
        "f1": round(f1, 3),
    }


def cout(m: dict, cout_panne: float, cout_alerte: float) -> float:
    """Calculer le coût des erreurs."""
    return m["fn"] * cout_panne + m["fp"] * cout_alerte


def meilleur_seuil(lignes: list[dict]) -> dict:
    """Choisir le seuil de coût minimal."""
    return min(
        lignes,
        key=lambda ligne: (ligne["cout"], -ligne["seuil"]),
    )


def seuil_theorique(
    cout_panne: float,
    cout_alerte: float,
) -> float:
    """Calculer le seuil théorique optimal."""
    return cout_alerte / (cout_alerte + cout_panne)
```

### Résultats de l'évaluation

Commande exécutée :

```bash
python -m maintai.evaluation
```

Résultats relevés :

| Seuil | VP | FP | FN | VN | Rappel | Précision | F1 | Coût (DH) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0,05 | 132 | 229 | 4 | 635 | 0,971 | 0,366 | 0,531 | 383 500 |
| 0,10 | 125 | 163 | 11 | 701 | 0,919 | 0,434 | 0,590 | 354 500 |
| **0,15** | **119** | **119** | **17** | **745** | **0,875** | **0,500** | **0,636** | **348 500** |
| 0,20 | 114 | 96 | 22 | 768 | 0,838 | 0,543 | 0,659 | 364 000 |
| 0,25 | 108 | 78 | 28 | 786 | 0,794 | 0,581 | 0,671 | 397 000 |
| 0,30 | 102 | 62 | 34 | 802 | 0,750 | 0,622 | 0,680 | 433 000 |
| 0,35 | 98 | 53 | 38 | 811 | 0,721 | 0,649 | 0,683 | 459 500 |
| 0,40 | 93 | 47 | 43 | 817 | 0,684 | 0,664 | 0,674 | 500 500 |
| 0,45 | 87 | 37 | 49 | 827 | 0,640 | 0,702 | 0,669 | 545 500 |
| 0,50 | 78 | 28 | 58 | 836 | 0,574 | 0,736 | 0,645 | 622 000 |
| 0,55 | 72 | 22 | 64 | 842 | 0,529 | 0,766 | 0,626 | 673 000 |
| 0,60 | 65 | 18 | 71 | 846 | 0,478 | 0,783 | 0,594 | 737 000 |
| 0,65 | 62 | 15 | 74 | 849 | 0,456 | 0,805 | 0,582 | 762 500 |
| 0,70 | 55 | 10 | 81 | 854 | 0,404 | 0,846 | 0,547 | 825 000 |
| 0,75 | 49 | 5 | 87 | 859 | 0,360 | 0,907 | 0,516 | 877 500 |
| 0,80 | 37 | 4 | 99 | 860 | 0,272 | 0,902 | 0,418 | 996 000 |
| 0,85 | 33 | 2 | 103 | 862 | 0,243 | 0,943 | 0,386 | 1 033 000 |
| 0,95 | 13 | 0 | 123 | 864 | 0,096 | 1,000 | 0,174 | 1 230 000 |

La ligne correspondant au seuil 0,90 n'a pas été correctement récupérée dans la sortie du terminal.

- Seuil théorique : 0,130.
- Seuil mesuré le moins cher : 0,15.
- Seuil maximisant le F1 : 0,35.

### Comparaison des seuils

| Indicateur | Seuil initial | Meilleur F1 | Moins cher |
|---|---:|---:|---:|
| Seuil | 0,30 | 0,35 | 0,15 |
| Rappel | 75 % | 72,1 % | 87,5 % |
| Précision | 62,2 % | 64,9 % | 50 % |
| F1 | 0,680 | 0,683 | 0,636 |
| Pannes ratées | 34 | 38 | 17 |
| Fausses alertes | 62 | 53 | 119 |
| Coût (DH) | 433 000 | 459 500 | 348 500 |

Le meilleur F1 n'est pas le seuil le moins cher, car le F1 ne tient pas directement compte des coûts différents des faux positifs et des faux négatifs.

Le seuil 0,15 permet une économie de 84 500 DH, soit environ 19,5 % par rapport au seuil initial.

Le seuil par défaut a été modifié dans `maintai/config.py` :

```python
threshold=float(os.getenv("MAINTAI_THRESHOLD", "0.15")),
```

### Validation du Sprint 1

```text
9 passed, 3 warnings in 24.82s
```

Après modification du seuil et réentraînement :

```text
17 failed, 116 passed, 6 warnings in 35.15s
```

## 3. Sprint 2 : expliquer le modèle

### Importance des variables

L'hypothèse métier est que la vibration et la température jouent un rôle important dans la détection des pannes. Cette interprétation est présentée rétrospectivement.

| Variable | Coefficient | Permutation |
|---|---:|---:|
| vibration_mm_s | 2,164 | 0,519 |
| temperature_c | 1,370 | 0,171 |
| load_pct | 1,248 | 0,162 |
| runtime_hours | 0,718 | 0,055 |

Les deux méthodes donnent le même classement :

1. Vibration.
2. Température.
3. Charge.
4. Heures de fonctionnement.

La vibration est la variable dominante dans les résultats du modèle.

### Code des fonctions d'explication

Les fonctions suivantes ont été implémentées dans `maintai/explain.py`.

```python
def importance_globale(model) -> dict:
    """Calculer le coefficient de chaque variable standardisée."""
    clf = model.named_steps["clf"]

    return {
        variable: round(float(coefficient), 3)
        for variable, coefficient in zip(FEATURES, clf.coef_[0])
    }


def contributions(model, releve: dict) -> dict:
    """Calculer les valeurs SHAP exactes sur l'échelle du logit."""

    clf = model.named_steps["clf"]
    scale = model.named_steps["scale"]

    X = pd.DataFrame([releve])[FEATURES]
    z = scale.transform(X)[0]

    valeurs = {
        variable: float(coefficient * valeur)
        for variable, coefficient, valeur
        in zip(FEATURES, clf.coef_[0], z)
    }

    base = float(clf.intercept_[0])
    logit = base + sum(valeurs.values())
    probabilite = 1 / (1 + math.exp(-logit))

    valeurs_triees = sorted(
        valeurs.items(),
        key=lambda item: abs(item[1]),
        reverse=True,
    )

    return {
        "base": round(base, 3),
        "contributions": {
            variable: round(valeur, 3)
            for variable, valeur in valeurs_triees
        },
        "logit": round(logit, 3),
        "probabilite": round(probabilite, 4),
    }
```

La fonction calcule une décomposition additive exacte du logit avant arrondi, avec le relevé moyen comme référence. Cette explication décrit le fonctionnement du modèle et ne démontre pas une relation de causalité physique.

### Route API POST /v1/explain

La route suivante a été ajoutée dans `maintai/api/main.py` :

```python
@router.post("/explain", response_model=ExplicationOut)
def explain(reading: SensorReading) -> ExplicationOut:
    predictor = state.get("predictor")

    if predictor is None:
        raise HTTPException(
            status_code=503,
            detail="Modèle non chargé : lancez python -m maintai.train puis redémarrez l'API",
        )

    resultat = contributions(
        predictor.model,
        reading.model_dump(),
    )

    return ExplicationOut(**resultat)
```

### Résultat de l'explication

Commande :

```bash
python -m maintai.explain
```

Résultat :

```text
Coefficients (effet d'un écart-type sur le logit) :
{'temperature_c': 1.37, 'vibration_mm_s': 2.164,
 'load_pct': 1.248, 'runtime_hours': 0.718}

Importance par permutation (baisse de l'average precision) :
{'temperature_c': 0.171, 'vibration_mm_s': 0.519,
 'load_pct': 0.162, 'runtime_hours': 0.055}

Relevé :
{'temperature_c': 72.5, 'vibration_mm_s': 6.1,
 'load_pct': 85.0, 'runtime_hours': 15000}

base (relevé moyen) : -3.728
vibration_mm_s   +3.125
temperature_c    +1.733
load_pct         +1.313
runtime_hours    +0.619

logit = +3.062 -> probabilité 0.9553
le modèle donne : 0.9553
```

La probabilité calculée à partir des contributions est identique à celle retournée par le modèle.

### Vérification avec Swagger

L'API a été démarrée avec Uvicorn.

Interface : `http://127.0.0.1:8000/docs`

Endpoint testé : `POST /v1/explain`.

Requête envoyée :

```json
{
  "temperature_c": 72.5,
  "vibration_mm_s": 6.1,
  "load_pct": 85,
  "runtime_hours": 15000
}
```

Réponse HTTP : **200 OK**.

```json
{
  "probabilite": 0.9553,
  "base": -3.728,
  "contributions": {
    "vibration_mm_s": 3.125,
    "temperature_c": 1.733,
    "load_pct": 1.313,
    "runtime_hours": 0.619
  }
}
```

### Message au chef d'équipe

La machine présente un risque de panne estimé à 95,53 %, principalement associé à sa vibration élevée selon le modèle. Une inspection préventive est recommandée.

### Validation du Sprint 2

Tests d'explication :

```text
6 passed, 3 warnings in 21.32s
```

Tests de l'API :

```text
4 passed, 4 warnings in 26.09s
```

Suite complète :

```text
10 failed, 123 passed, 6 warnings in 37.02s
```

## 4. Sprint 3 : tester le comportement, documenter, livrer

### Tests de comportement

Les tests vérifient :

- Un rappel minimal de 85 %.
- Une précision minimale de 45 %.
- L'augmentation du risque lorsque la température augmente.
- L'augmentation du risque lorsque la vibration augmente.
- L'augmentation du risque lorsque la charge augmente.
- L'augmentation du risque lorsque les heures de fonctionnement augmentent.
- L'invariance de la prédiction à l'ordre des champs.
- Le déclenchement d'une alerte pour une machine très usée.

Les deux exigences de qualité sont regroupées dans un même test.

### Code des trois tests complétés

```python
@pytest.mark.parametrize("variable", FEATURES)
def test_plus_d_usure_ne_fait_jamais_baisser_le_risque(model, variable):
    releve_normal = NORMAL.copy()
    releve_use = NORMAL.copy()
    releve_use[variable] += HAUSSES[variable]

    risque_normal = proba(model, releve_normal)
    risque_use = proba(model, releve_use)

    assert risque_use > risque_normal


def test_l_ordre_des_champs_ne_change_rien(model):
    releve_normal = NORMAL.copy()
    releve_inverse = dict(reversed(list(releve_normal.items())))

    risque_normal = proba(model, releve_normal)
    risque_inverse = proba(model, releve_inverse)

    assert risque_inverse == pytest.approx(risque_normal)


def test_une_machine_tres_usee_declenche_une_alerte(model):
    machine_usee = {
        "temperature_c": 85.0,
        "vibration_mm_s": 9.0,
        "load_pct": 95.0,
        "runtime_hours": 19000,
    }

    risque = proba(model, machine_usee)

    assert risque >= get_settings().threshold
```

Résultat :

```text
7 passed, 3 warnings in 25.74s
```

### Classification des fichiers de tests

| Niveau | Fichiers |
|---|---|
| Données | test_data.py |
| Modèle | test_train.py, test_evaluation.py, test_explain.py, test_comportement.py, test_tracking.py |
| API | test_api.py, test_assistant_api.py, test_explain_api.py, test_security.py, test_monitoring.py |
| Client et interface | test_client.py, test_cli.py, test_ui.py |
| RAG et LLM | test_answer.py, test_rag.py, test_llm.py, test_securite_rag.py, test_assistant_api.py |
| Livraison | test_package.py, test_docker.py, test_ci.py, test_model_card.py |

### Documentation et version

- Fiche `docs/model_card.md` renseignée : oui.
- ADR 009 rédigé : oui.
- Version du projet : 1.0.0.
- Seuil de décision : 0,15.

### Validation finale

```text
133 passed, 6 warnings in 39.68s
```

Après correction des erreurs Ruff :

```text
All checks passed!
133 passed, 6 warnings in 47.02s
```

### Évolution des tests

| Phase | Tests réussis | Tests échoués |
|---|---:|---:|
| Installation initiale | 106 | 27 |
| Sprint 1 | 116 | 17 |
| Sprint 2 | 123 | 10 |
| Sprint 3 | 133 | 0 |

**Taux de réussite final : 100 %.**

Le tag et l'image GHCR restent à publier et à vérifier.

## 5. Décision : ADR 009 — Le seuil par le coût

Le fichier `docs/adr/009-seuil-par-le-cout.md` documente la décision de remplacer le seuil initial de 0,30 par le seuil de 0,15.

### Options étudiées

- Conserver le seuil initial de 0,30.
- Utiliser le seuil de 0,35 maximisant le F1.
- Adopter le seuil de 0,15 minimisant le coût économique.

### Décision retenue

Le seuil de 0,15 est retenu.

| Indicateur | Avant | Après |
|---|---:|---:|
| Seuil | 0,30 | 0,15 |
| Alertes | 164 | 238 |
| Pannes détectées | 102 | 119 |
| Pannes ratées | 34 | 17 |
| Fausses alertes | 62 | 119 |
| Coût total | 433 000 DH | 348 500 DH |

Le nouveau seuil augmente le nombre d'inspections, mais réduit de moitié le nombre de pannes non détectées.

L'économie totale estimée est de 84 500 DH pour 1 000 relevés, soit une réduction de 19,5 % du coût par rapport au seuil initial.

## 6. Questions de compréhension

### 1. Le modèle est-il inutile si son exactitude est identique à celle de la méthode « jamais de panne » ?

Non. L'exactitude seule est insuffisante lorsque les classes sont déséquilibrées.

La méthode « jamais de panne » possède une exactitude de 86,4 %, mais ne détecte aucune panne.

MaintAI possède également une exactitude de 86,4 %, mais détecte 119 pannes sur 136, soit un rappel de 87,5 %.

Le coût estimé passe de 1 360 000 DH à 348 500 DH.

Le modèle est donc beaucoup plus utile pour la maintenance prédictive dans ce scénario.

### 2. Pourquoi ne pas choisir le seuil 0,5 ?

Le seuil 0,5 n'est pas nécessairement optimal, car les deux types d'erreurs n'ont pas le même coût.

| Indicateur | Seuil 0,50 | Seuil 0,15 |
|---|---:|---:|
| Pannes ratées | 58 | 17 |
| Rappel | 57,4 % | 87,5 % |
| Coût | 622 000 DH | 348 500 DH |

Le seuil 0,15 permet une économie estimée de 273 500 DH par rapport au seuil 0,50.

### 3. Pourquoi base + contributions = logit ne fonctionne-t-il pas directement pour une forêt aléatoire ?

La régression logistique utilise une combinaison linéaire des variables standardisées et de leurs coefficients.

Une forêt aléatoire combine plusieurs arbres de décision qui utilisent des conditions non linéaires et des interactions entre variables.

Elle ne possède donc pas les mêmes coefficients linéaires permettant ce calcul direct.

Des méthodes d'explication comme TreeSHAP peuvent être utilisées pour expliquer les prédictions d'une forêt aléatoire.

### 4. Pourquoi un test de comportement peut-il échouer alors que les tests unitaires passent ?

Les tests unitaires vérifient le fonctionnement du code, tandis que les tests de comportement vérifient les propriétés du modèle entraîné.

Après un nouvel entraînement, les données, les coefficients ou les performances peuvent avoir changé.

Le code peut fonctionner correctement alors que le modèle ne respecte plus les exigences métier.

Il faut donc contrôler les données, les performances et le comportement du nouveau modèle avant sa publication.

## 7. Le rendu Git

- Dépôt : https://github.com/hakaty/projet-intelligence-artificielle-mardi
- Branche : `tp10`.
- Commits : `1589a79` et `deedb20`.
- Pull Request : https://github.com/hakaty/projet-intelligence-artificielle-mardi/pull/24
- CI GitHub #8 : verte (2 min 48 s).
- Ruff : All checks passed!
- Pytest : 133 passed, 0 failed.
- Merge : en attente.
- Tag `v1.0.0` : en attente.
- Image Docker prévue : `ghcr.io/hakaty/maintai:v1.0.0`.
- Publication GHCR : en attente de vérification.

## 8. Ce qui reste flou

Les données utilisées étant synthétiques, il reste nécessaire de vérifier la capacité de généralisation du modèle sur des données industrielles réelles.

Le seuil optimal dépend également des coûts économiques de l'entreprise. Si ces coûts changent, le seuil devra être recalculé.

Les explications permettent de comprendre les décisions du modèle, mais ne prouvent pas les causes physiques des pannes.

## Conclusion

Ce TP a permis de transformer MaintAI en un modèle évalué, explicable, documenté et testé.

Les trois sprints ont permis de choisir un seuil adapté aux coûts métier, d'expliquer les prédictions et de vérifier automatiquement le comportement du modèle.

La version 1.0.0 a obtenu 133 tests réussis sur 133. L'API d'explication a également été validée avec Swagger et un code HTTP 200.

Le code a été poussé sur GitHub et la CI a été validée. La dernière étape consiste à fusionner la Pull Request, publier le tag et vérifier la disponibilité de l'image Docker.
