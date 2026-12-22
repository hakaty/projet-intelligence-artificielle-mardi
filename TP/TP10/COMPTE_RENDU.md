# Compte rendu · TP10 : MaintAI 1.0, mesuré, expliqué, documenté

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

Les cinq fonctions suivantes ont été implémentées dans `maintai/evaluation.py` :

- `matrice_confusion` : calcul des vrais positifs, faux positifs, faux négatifs et vrais négatifs.
- `metriques` : calcul du rappel, de la précision et du F1.
- `cout` : calcul du coût économique des erreurs.
- `meilleur_seuil` : recherche du seuil minimisant le coût.
- `seuil_theorique` : calcul du seuil théorique selon les coûts.

Le code source de référence est disponible dans `maintai/evaluation.py`.

### Résultats de l'évaluation

Extrait de `python -m maintai.evaluation` :

```text
seuil  VP   FP   FN   VN   rappel precision    F1      cout
0.05   132  229   4  635   0.971    0.366    0.531   383500
0.10   125  163  11  701   0.919    0.434    0.590   354500
0.15   119  119  17  745   0.875    0.500    0.636   348500
0.20   114   96  22  768   0.838    0.543    0.659   364000
0.25   108   78  28  786   0.794    0.581    0.671   397000
0.30   102   62  34  802   0.750    0.622    0.680   433000
0.35    98   53  38  811   0.721    0.649    0.683   459500
0.50    78   28  58  836   0.574    0.736    0.645   622000

Seuil theorique : 0.130
Seuil mesure le moins cher : 0.15
```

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

Ce classement est cohérent avec les facteurs d'usure représentés dans les données synthétiques. La vibration est le facteur dominant observé.

### Résultat de l'explication

Sortie de `python -m maintai.explain` :

```text
Coefficients :
temperature_c: 1.37
vibration_mm_s: 2.164
load_pct: 1.248
runtime_hours: 0.718

Importance par permutation :
temperature_c: 0.171
vibration_mm_s: 0.519
load_pct: 0.162
runtime_hours: 0.055

base : -3.728
vibration_mm_s : +3.125
temperature_c  : +1.733
load_pct       : +1.313
runtime_hours  : +0.619

logit = +3.062
probabilite = 0.9553
le modele donne : 0.9553
```

Les fonctions `importance_globale` et `contributions` ont été implémentées dans `maintai/explain.py`.

La route `POST /v1/explain` a été implémentée dans `maintai/api/main.py`.

### Vérification avec Swagger

Requête envoyée :

```json
{
  "temperature_c": 72.5,
  "vibration_mm_s": 6.1,
  "load_pct": 85,
  "runtime_hours": 15000
}
```

Réponse HTTP : 200 OK.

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

La machine présente un risque de panne estimé à 95,53 %, principalement associé à sa vibration élevée ; une inspection préventive est recommandée.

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

Les tests suivants ont été réalisés :

- Vérification du rappel minimal de 85 %.
- Vérification de la précision minimale de 45 %.
- Augmentation du risque lorsque la température augmente.
- Augmentation du risque lorsque la vibration augmente.
- Augmentation du risque lorsque la charge augmente.
- Augmentation du risque lorsque les heures de fonctionnement augmentent.
- Invariance de la prédiction à l'ordre des champs.
- Déclenchement d'une alerte pour une machine très usée.

Les deux exigences de qualité sont regroupées dans un même test.

Les trois fonctions complétées sont :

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

### Documentation

La fiche `docs/model_card.md` est remplie : **oui**.

La version du projet a été mise à jour vers `1.0.0`.

### Validation finale

```text
133 passed, 6 warnings in 39.68s
```

| Phase | Tests réussis | Tests échoués |
|---|---:|---:|
| Installation initiale | 106 | 27 |
| Sprint 1 | 116 | 17 |
| Sprint 2 | 123 | 10 |
| Sprint 3 | 133 | 0 |

Taux de réussite final : **100 %**.

Le tag et l'image GHCR restent à publier et à vérifier.

## 5. Décision : ADR 009 — Le seuil par le coût

Le fichier `docs/adr/009-seuil-par-le-cout.md` documente la décision de remplacer le seuil initial de 0,30 par le seuil de 0,15.

| Indicateur | Avant | Après |
|---|---:|---:|
| Seuil | 0,30 | 0,15 |
| Alertes | 164 | 238 |
| Pannes détectées | 102 | 119 |
| Pannes ratées | 34 | 17 |
| Fausses alertes | 62 | 119 |
| Coût total | 433 000 DH | 348 500 DH |

Le nouveau seuil augmente le nombre d'inspections, mais réduit de moitié le nombre de pannes non détectées.

L'économie totale est de 84 500 DH pour 1 000 relevés.

## 6. Questions de compréhension

### 1. Le modèle est-il inutile si son exactitude est identique à celle de la méthode « jamais de panne » ?

Non. L'exactitude seule est insuffisante lorsque les classes sont déséquilibrées.

La méthode « jamais de panne » possède une exactitude de 86,4 %, mais ne détecte aucune panne.

MaintAI possède également une exactitude de 86,4 %, mais détecte 119 pannes sur 136, soit un rappel de 87,5 %.

Le coût passe de 1 360 000 DH à 348 500 DH.

Le modèle est donc beaucoup plus utile pour la maintenance prédictive.

### 2. Pourquoi ne pas choisir le seuil 0,5 ?

Le seuil 0,5 n'est pas nécessairement optimal, car les deux types d'erreurs n'ont pas le même coût.

| Indicateur | Seuil 0,50 | Seuil 0,15 |
|---|---:|---:|
| Pannes ratées | 58 | 17 |
| Rappel | 57,4 % | 87,5 % |
| Coût | 622 000 DH | 348 500 DH |

Le seuil 0,15 permet une économie de 273 500 DH par rapport au seuil 0,50.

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
- Branche locale : `tp10`
- Dossier : `TP/TP10`
- Version : `1.0.0`
- Tests locaux : 133 réussis, 0 échoué.
- Commit : à effectuer.
- Pull Request : à créer.
- CI GitHub : à vérifier.
- Tag `v1.0.0` : à publier.
- Image GHCR : à vérifier après publication.

## 8. Ce qui reste flou

Les données utilisées étant synthétiques, il reste nécessaire de vérifier la capacité de généralisation du modèle sur des données industrielles réelles.

Le seuil optimal dépend également des coûts économiques de l'entreprise. Si ces coûts changent, le seuil devra être recalculé.

## Conclusion

Ce TP a permis de transformer MaintAI en un modèle évalué, explicable, documenté et testé.

Les trois sprints ont permis de choisir un seuil adapté aux coûts métier, d'expliquer les prédictions et de vérifier automatiquement le comportement du modèle.

La version 1.0.0 a obtenu 133 tests réussis sur 133. L'API d'explication a également été validée avec Swagger et un code HTTP 200.

La dernière étape consiste à publier le projet sur GitHub et à vérifier la chaîne de livraison continue.