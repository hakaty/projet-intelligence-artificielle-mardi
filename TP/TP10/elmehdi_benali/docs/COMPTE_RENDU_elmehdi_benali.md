# Compte rendu — TP10 : MaintAI 1.0 mesuré, expliqué et documenté

**Groupe :** G2 · **Membre :** El Mehdi Benali · **Date du document :** 22/12/2026 à 17h25

## 1. Mise en place

Python 3.11, environnement `.venv` sous Windows ; version MaintAI 1.0.0. Données synthétiques : 5 000 relevés, dont 4 000 pour l’entraînement et 1 000 pour le test ; taux de panne global 13,6 %. La sortie pytest avant correction n’a pas été relevée ; il ne faut pas la confondre avec les résultats après correction.

Après correction sur le PC : `133 passed, 4 warnings in 29.90s`. Après suppression de deux directives `noqa` inutilisées : `ruff check maintai tests ui` donne `All checks passed!` Les avertissements ne sont pas des échecs. L’installation et les tests ont été effectués sur le PC de l’étudiant.

## 2. Sprint 1 — Seuil choisi par le coût

**Prédiction avant mesure :** non communiquée ; à renseigner seulement si notée avant les essais. Coût d’une panne ratée : 10 000 DH ; fausse alerte : 1 500 DH.

### Fonctions

```python
def matrice_confusion(y_vrai, proba, seuil: float) -> dict:
    """Les quatre cases : vrais positifs, faux positifs, faux négatifs, vrais négatifs."""
    # TP10 · sprint 1 : une alerte, c'est p >= seuil.
    #   alerte et panne (y == 1) : vp ; alerte sans panne : fp ; pas d'alerte mais panne : fn ; sinon : vn
    #   rendre {"vp": ..., "fp": ..., "fn": ..., "vn": ...}
    m = {"vp": 0, "fp": 0, "fn": 0, "vn": 0}
    for y, p in zip(y_vrai, proba):
        if p >= seuil:
            m["vp" if y == 1 else "fp"] += 1
        else:
            m["fn" if y == 1 else "vn"] += 1
    return m

def metriques(m: dict) -> dict:
    """Rappel, précision et F1 à partir de la matrice ; 0 quand la division est impossible."""
    # TP10 · sprint 1 :
    #   rappel = vp / (vp + fn)        la part des pannes que le modèle voit
    #   précision = vp / (vp + fp)     la part des alertes qui sont de vraies pannes
    #   F1 = 2 × rappel × précision / (rappel + précision)
    #   0.0 quand le dénominateur vaut 0 ; chaque valeur arrondie à 3 chiffres
    vp, fp, fn = m["vp"], m["fp"], m["fn"]
    rappel = vp / (vp + fn) if vp + fn else 0.0
    precision = vp / (vp + fp) if vp + fp else 0.0
    f1 = 2 * rappel * precision / (rappel + precision) if rappel + precision else 0.0
    return {"rappel": round(rappel, 3), "precision": round(precision, 3), "f1": round(f1, 3)}

def cout(m: dict, cout_panne: float, cout_alerte: float) -> float:
    """Une panne ratée coûte cout_panne ; une fausse alerte coûte cout_alerte."""
    return m["fn"] * cout_panne + m["fp"] * cout_alerte

def meilleur_seuil(lignes: list[dict]) -> dict:
    """Le seuil de plus faible coût ; à coût égal, le plus haut (moins d'alertes)."""
    # TP10 · sprint 1 : min(lignes, key=...) avec une clé qui trie d'abord par coût, puis par seuil décroissant
    return min(lignes, key=lambda ligne: (ligne["cout"], -ligne["seuil"]))

def seuil_theorique(cout_panne: float, cout_alerte: float) -> float:
    """Le seuil qui minimise le coût si les probabilités du modèle sont justes (bien calibrées)."""
    # TP10 · sprint 1 : alerter vaut la peine quand p × cout_panne > (1 - p) × cout_alerte. Résolvez pour p.
    return cout_alerte / (cout_panne + cout_alerte)
```

### Résultats réels du balayage

| Option | Seuil | VP | FP | FN | VN | Rappel | Précision | F1 | Coût DH / 1 000 relevés |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Seuil initial | 0,30 | 102 | 62 | 34 | 802 | 0,750 | 0,622 | 0,680 | 433 000 |
| Meilleur F1 observé | 0,35 | 98 | 53 | 38 | 811 | 0,721 | 0,649 | 0,683 | 459 500 |
| Coût minimal observé | **0,15** | 119 | 119 | 17 | 745 | 0,875 | 0,500 | 0,636 | **348 500** |

Le seuil théorique vaut 1 500 / 11 500 = 0,1304 si les probabilités sont bien calibrées. Le seuil empirique le moins cher sur la grille est 0,15 ; F1 ne pondère pas les erreurs selon les coûts retenus. Par rapport à 0,30, 0,15 fait passer les pannes ratées de 34 à 17 et les fausses alertes de 62 à 119. Voir l’ADR 009.

## 3. Sprint 2 — Expliquer le modèle

Coefficients sur les variables standardisées : vibration 2,164 ; température 1,370 ; charge 1,248 ; heures 0,718. Importance par permutation (baisse d’average precision) : vibration 0,519 ; température 0,171 ; charge 0,162 ; heures 0,055. L’ordre observé est donc identique pour ces deux méthodes : vibration, température, charge, heures. Prédiction personnelle avant mesure : non communiquée.

Pour 72,5 °C, 6,1 mm/s, 85 % et 15 000 h : base −3,728 ; contributions vibration +3,125, température +1,733, charge +1,313 et heures +0,619 ; logit +3,062 ; probabilité 0,9553.

### Fonctions et route API

```python
def importance_globale(model) -> dict:
    """Le coefficient de chaque variable standardisée : l'effet d'un écart-type sur le logit."""
    # TP10 · sprint 2 : le classifieur est model.named_steps["clf"] ; ses coefficients sont dans clf.coef_[0],
    #   dans l'ordre de FEATURES. Rendre {variable: coefficient arrondi à 3 chiffres}.
    return {f: round(float(v), 3) for f, v in zip(FEATURES, model.named_steps["clf"].coef_[0])}

def contributions(model, releve: dict) -> dict:
    """Valeurs SHAP exactes d'un relevé, sur l'échelle du logit."""
    # TP10 · sprint 2 :
    #   1. z : le relevé standardisé, model.named_steps["scale"].transform(pd.DataFrame([releve])[FEATURES])[0]
    #   2. la contribution de chaque variable : son coefficient × sa valeur standardisée
    #   3. base = clf.intercept_[0] ; logit = base + somme des contributions ; probabilité = 1 / (1 + e^(-logit))
    #   4. rendre {"base": ..., "contributions": {...}, "logit": ..., "probabilite": ...}
    #      contributions triées de la plus forte à la plus faible en valeur absolue ;
    #      base, contributions et logit arrondis à 3 chiffres, probabilité à 4
    clf = model.named_steps["clf"]
    z = model.named_steps["scale"].transform(pd.DataFrame([releve])[FEATURES])[0]
    valeurs = {f: float(coef * x) for f, coef, x in zip(FEATURES, clf.coef_[0], z)}
    base = float(clf.intercept_[0])
    logit = base + sum(valeurs.values())
    probabilite = 1 / (1 + math.exp(-logit)) if logit >= 0 else math.exp(logit) / (1 + math.exp(logit))
    triees = dict(sorted(valeurs.items(), key=lambda item: abs(item[1]), reverse=True))
    return {"base": round(base, 3), "contributions": {f: round(v, 3) for f, v in triees.items()},
            "logit": round(logit, 3), "probabilite": round(probabilite, 4)}

@router.post("/explain", response_model=ExplicationOut)
def explain(reading: SensorReading) -> ExplicationOut:
    """TP10 : la probabilité, et ce que chaque variable y a contribué."""
    # Comme /v1/predict : 503 si le modèle n'est pas chargé (state["predictor"] vaut None).
    # Sinon : contributions(predictor.model, reading.model_dump()), rendue dans un ExplicationOut.
    predictor = state.get("predictor")
    if predictor is None:
        raise HTTPException(status_code=503, detail="Modèle non chargé : lancez python -m maintai.train")
    return ExplicationOut(**contributions(predictor.model, reading.model_dump()))
```

### Vérification Swagger sur le PC

`POST /v1/explain` : HTTP 200, probabilité 0,9553, base −3,728, contributions indiquées ci-dessus. `POST /v1/predict` avec le même relevé : HTTP 200, `failure_probability = 0,9553`, `alert = true`, seuil 0,15. Les deux routes concordent.

Phrase pour le chef d’équipe : « Ce relevé dépasse le seuil ; la vibration contribue le plus à l’alerte calculée. Vérifions la machine selon la procédure. » L’explication décrit le modèle et ne démontre pas la cause physique.

## 4. Sprint 3 — Comportement et documentation

```python
@pytest.mark.parametrize("variable", FEATURES)
def test_plus_d_usure_ne_fait_jamais_baisser_le_risque(model, variable):
    # Partir de NORMAL, augmenter seulement `variable` de HAUSSES[variable] : la probabilité doit monter.
    augmente = dict(NORMAL)
    augmente[variable] += HAUSSES[variable]
    assert proba(model, augmente) > proba(model, NORMAL)

def test_l_ordre_des_champs_ne_change_rien(model):
    # Le même relevé, avec ses champs dans l'ordre inverse : la même probabilité (pytest.approx).
    inverse = dict(reversed(list(NORMAL.items())))
    assert proba(model, inverse) == pytest.approx(proba(model, NORMAL))

def test_une_machine_tres_usee_declenche_une_alerte(model):
    # 85 °C, 9 mm/s, 95 % de charge, 19 000 h : la probabilité doit atteindre le seuil de get_settings().
    usee = {"temperature_c": 85.0, "vibration_mm_s": 9.0, "load_pct": 95.0, "runtime_hours": 19000}
    assert proba(model, usee) >= get_settings().threshold
```

| Niveau | Exemples de tests |
|---|---|
| Données | `test_data.py` |
| Modèle et explication | `test_train.py`, `test_evaluation.py`, `test_explain.py`, `test_comportement.py` |
| API | `test_api.py`, `test_security.py`, `test_explain_api.py`, `test_assistant_api.py` |
| Client et interface | `test_client.py`, `test_cli.py`, `test_ui.py` |
| RAG et LLM | `test_rag.py`, `test_answer.py`, `test_llm.py`, `test_securite_rag.py` |
| Livraison et suivi | `test_package.py`, `test_docker.py`, `test_ci.py`, `test_model_card.py`, `test_tracking.py` |

La fiche `docs/model_card.md` est présente et les cinq tests `test_model_card.py` ont réussi sur le PC. Tag `v1.0.0`, CI distante et image GHCR : état de ce rendu personnel non vérifié ; à compléter après publication.

## 5. ADR 009

L’ADR 009 documente le choix de 0,15, le coût et les compromis. Les résultats du PC concordent avec les mesures de référence déjà inscrites. Les calculs sont basés sur des données synthétiques et des coûts hypothétiques.

## 6. Questions de compréhension

1. Une exactitude identique à la baseline ne suffit pas à juger l’utilité : à 0,15 le modèle détecte 119 pannes sur 136, alors que la baseline « jamais de panne » n’en détecte aucune ; il produit aussi des fausses alertes.
2. Au seuil 0,5, le coût mesuré est 622 000 DH, contre 348 500 DH à 0,15, selon les hypothèses du TP. Le seuil doit refléter les conséquences des erreurs.
3. Une forêt aléatoire ne possède pas la même décomposition linéaire coefficient × valeur standardisée sur le logit ; il faut une méthode d’explication adaptée.
4. Un échec de test de comportement peut signaler une évolution du modèle ou des données à l’entraînement, même si les fonctions s’exécutent correctement ; il faut analyser les nouvelles prédictions.

## 7. Ticket de sortie

1. L’exactitude seule masque la rareté des pannes : la baseline obtient aussi 0,864 tout en ayant un rappel nul.
2. Le F1 n’intègre pas les coûts asymétriques des fausses alertes et pannes ratées.
3. Base plus contributions reconstitue le logit de ce modèle ; cela ne prouve aucune causalité physique.
4. À compléter personnellement : points encore flous avant la soutenance.

## 8. Rendu Git

Branche, commit, lien de pull request, état de la CI, tag et image : à renseigner après vérification du dépôt. Éviter de publier les secrets et les fichiers générés.
