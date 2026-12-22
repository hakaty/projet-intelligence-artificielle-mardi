"""TP10 · sprint 3 : tester le comportement du modèle, et pas seulement le code.

Trois familles :
  - la qualité minimale ;
  - les tests de direction ;
  - les tests d'invariance.
"""

import joblib
import pandas as pd
import pytest

from maintai.config import FEATURES, get_settings
from maintai.evaluation import matrice_confusion, metriques


NORMAL = {
    "temperature_c": 60.0,
    "vibration_mm_s": 3.0,
    "load_pct": 60.0,
    "runtime_hours": 10000,
}

HAUSSES = {
    "temperature_c": 10,
    "vibration_mm_s": 2,
    "load_pct": 20,
    "runtime_hours": 5000,
}


@pytest.fixture
def model(trained_model):
    return joblib.load(
        trained_model / "models" / "model.joblib"
    )


def proba(model, releve: dict) -> float:
    return float(
        model.predict_proba(
            pd.DataFrame([releve])[FEATURES]
        )[0, 1]
    )


def test_qualite_minimale_au_seuil_choisi(model, trained_model):
    from maintai.data import load_data, split

    _, X_test, _, y_test = split(
        load_data(trained_model / "sensors.csv")
    )

    p = model.predict_proba(X_test)[:, 1]

    m = metriques(
        matrice_confusion(
            list(y_test),
            list(p),
            get_settings().threshold,
        )
    )

    assert m["rappel"] >= 0.85
    assert m["precision"] >= 0.45


@pytest.mark.parametrize("variable", FEATURES)
def test_plus_d_usure_ne_fait_jamais_baisser_le_risque(model, variable):
    """Une augmentation de l'usure doit augmenter le risque."""

    releve_normal = NORMAL.copy()
    releve_use = NORMAL.copy()

    releve_use[variable] += HAUSSES[variable]

    risque_normal = proba(model, releve_normal)
    risque_use = proba(model, releve_use)

    assert risque_use > risque_normal


def test_l_ordre_des_champs_ne_change_rien(model):
    """L'ordre des variables ne doit pas modifier la prédiction."""

    releve_normal = NORMAL.copy()

    releve_inverse = dict(
        reversed(list(releve_normal.items()))
    )

    risque_normal = proba(model, releve_normal)
    risque_inverse = proba(model, releve_inverse)

    assert risque_inverse == pytest.approx(risque_normal)


def test_une_machine_tres_usee_declenche_une_alerte(model):
    """Une machine très usée doit déclencher une alerte."""

    machine_usee = {
        "temperature_c": 85.0,
        "vibration_mm_s": 9.0,
        "load_pct": 95.0,
        "runtime_hours": 19000,
    }

    risque = proba(model, machine_usee)

    assert risque >= get_settings().threshold