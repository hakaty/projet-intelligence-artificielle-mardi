"""Évaluer le modèle : matrice de confusion, rappel,
précision, F1 et coût de chaque seuil.
"""

import argparse
import json
import sys

import joblib

from maintai.config import get_settings
from maintai.data import load_data, split


SEUILS = [round(0.05 * i, 2) for i in range(1, 20)]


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


def balayer(
    y_vrai,
    proba,
    cout_panne: float,
    cout_alerte: float,
    seuils=SEUILS,
) -> list[dict]:
    """Évaluer les performances et le coût de chaque seuil."""
    lignes = []

    for s in seuils:
        m = matrice_confusion(y_vrai, proba, s)

        lignes.append({
            "seuil": s,
            **m,
            **metriques(m),
            "cout": cout(m, cout_panne, cout_alerte),
        })

    return lignes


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


def main(argv: list[str] | None = None) -> dict:
    p = argparse.ArgumentParser(
        prog="python -m maintai.evaluation"
    )

    p.add_argument(
        "--cout-panne",
        type=float,
        default=10000,
        help="coût d'une panne ratée (dirhams)",
    )

    p.add_argument(
        "--cout-alerte",
        type=float,
        default=1500,
        help="coût d'une fausse alerte (dirhams)",
    )

    args = p.parse_args(
        sys.argv[1:] if argv is None else argv
    )

    s = get_settings()

    model = joblib.load(s.model_path)

    _, X_test, _, y_test = split(
        load_data(s.data_path)
    )

    proba = model.predict_proba(X_test)[:, 1]

    lignes = balayer(
        list(y_test),
        list(proba),
        args.cout_panne,
        args.cout_alerte,
    )

    meilleur = meilleur_seuil(lignes)

    print(
        f"{'seuil':>6} {'VP':>4} {'FP':>4} "
        f"{'FN':>4} {'VN':>4} {'rappel':>7} "
        f"{'précision':>9} {'F1':>6} {'coût (DH)':>11}"
    )

    for ligne in lignes:
        marque = (
            "  <- le moins cher"
            if ligne is meilleur
            else ""
        )

        print(
            f"{ligne['seuil']:6.2f} "
            f"{ligne['vp']:4d} "
            f"{ligne['fp']:4d} "
            f"{ligne['fn']:4d} "
            f"{ligne['vn']:4d} "
            f"{ligne['rappel']:7.3f} "
            f"{ligne['precision']:9.3f} "
            f"{ligne['f1']:6.3f} "
            f"{ligne['cout']:11,.0f}{marque}"
        )

    theorie = seuil_theorique(
        args.cout_panne,
        args.cout_alerte,
    )

    print(
        f"Seuil théorique : {theorie:.3f} ; "
        f"seuil mesuré le moins cher : "
        f"{meilleur['seuil']:.2f}"
    )

    print(
        f"Pour l'adopter : python -m maintai.train "
        f"--threshold {meilleur['seuil']}"
    )

    resultat = {
        "cout_panne": args.cout_panne,
        "cout_alerte": args.cout_alerte,
        "seuil_theorique": round(theorie, 3),
        "meilleur": meilleur,
        "lignes": lignes,
    }

    (s.models_dir / "evaluation.json").write_text(
        json.dumps(resultat, indent=2),
        encoding="utf-8",
    )

    return resultat


if __name__ == "__main__":
    main()