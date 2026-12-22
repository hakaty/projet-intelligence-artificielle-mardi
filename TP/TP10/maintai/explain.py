"""Expliquer le modèle : quelles variables comptent en général,
et pourquoi telle alerte.
"""

import argparse
import math
import sys

import joblib
import pandas as pd
from sklearn.inspection import permutation_importance

from maintai.config import FEATURES, SEED, get_settings
from maintai.data import load_data, split


def importance_globale(model) -> dict:
    """Calculer le coefficient de chaque variable standardisée."""
    clf = model.named_steps["clf"]

    return {
        variable: round(float(coefficient), 3)
        for variable, coefficient in zip(FEATURES, clf.coef_[0])
    }


def importance_permutation(model, X, y, n_repeats: int = 10) -> dict:
    """Calculer la baisse de précision moyenne par permutation."""
    r = permutation_importance(
        model,
        X,
        y,
        scoring="average_precision",
        n_repeats=n_repeats,
        random_state=SEED,
    )

    return {
        f: round(float(v), 3)
        for f, v in zip(FEATURES, r.importances_mean)
    }


def contributions(model, releve: dict) -> dict:
    """Calculer les valeurs SHAP exactes sur l'échelle du logit."""

    clf = model.named_steps["clf"]
    scale = model.named_steps["scale"]

    # Standardisation du relevé
    X = pd.DataFrame([releve])[FEATURES]
    z = scale.transform(X)[0]

    # Calcul des contributions individuelles
    valeurs = {
        variable: float(coefficient * valeur)
        for variable, coefficient, valeur
        in zip(FEATURES, clf.coef_[0], z)
    }

    # Calcul de la base, du logit et de la probabilité
    base = float(clf.intercept_[0])
    logit = base + sum(valeurs.values())
    probabilite = 1 / (1 + math.exp(-logit))

    # Trier les contributions par importance absolue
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


def main(argv: list[str] | None = None) -> None:
    p = argparse.ArgumentParser(
        prog="python -m maintai.explain"
    )

    p.add_argument("--temperature", type=float, default=72.5)
    p.add_argument("--vibration", type=float, default=6.1)
    p.add_argument("--charge", type=float, default=85.0)
    p.add_argument("--heures", type=float, default=15000)

    a = p.parse_args(
        sys.argv[1:] if argv is None else argv
    )

    s = get_settings()

    model = joblib.load(s.model_path)

    _, X_test, _, y_test = split(
        load_data(s.data_path)
    )

    print(
        "Coefficients (effet d'un écart-type sur le logit) :",
        importance_globale(model),
    )

    print(
        "Importance par permutation (baisse de l'average precision) :",
        importance_permutation(model, X_test, y_test),
    )

    releve = {
        "temperature_c": a.temperature,
        "vibration_mm_s": a.vibration,
        "load_pct": a.charge,
        "runtime_hours": a.heures,
    }

    e = contributions(model, releve)

    print(f"Relevé : {releve}")
    print(f"  base (relevé moyen) : {e['base']:+.3f}")

    for f, v in e["contributions"].items():
        print(f"  {f:16s} {v:+.3f}")

    print(
        f"  logit = {e['logit']:+.3f}"
        f"  ->  probabilité {e['probabilite']:.4f}"
    )

    print(
        f"  le modèle donne : "
        f"{model.predict_proba(pd.DataFrame([releve])[FEATURES])[0, 1]:.4f}"
    )


if __name__ == "__main__":
    main()