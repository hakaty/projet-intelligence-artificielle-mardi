"""Contrat entre le modèle (Membre 1 · Hajar) et l'API (Membre 2 · Malak).

L'API appelle count_image et count_video par app/integrations.py.
Les formats sont DetectionOut et CountOut dans backend/app/api/schemas.py :
ne pas les changer sans prévenir Malak.
"""
import os
from collections import Counter
from functools import lru_cache
from pathlib import Path
from threading import Lock

from ultralytics import YOLO

from .compteur import CLASSES
from .video import count_video as _compter
from .video import lire_infos

LABELS = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}
_EN_ANGLAIS = {CLASSES[c]: label for c, label in LABELS.items()}
_ML = Path(__file__).resolve().parent.parent
_verrou = Lock()


@lru_cache(maxsize=1)
def modele_production() -> str:
    """Modèle « production » de MLflow, sinon MODELE_LOCAL, le dossier OpenVINO ou yolo26n.pt."""
    exporte = _ML / "yolo26n_openvino_model"
    repli = os.environ.get("MODELE_LOCAL") or str(exporte if exporte.exists() else _ML / "yolo26n.pt")
    try:
        from .registre import charger_production
    except ImportError:  # MLflow non installé
        return repli
    return charger_production(repli)[0]


@lru_cache(maxsize=1)
def _yolo_image() -> YOLO:
    return YOLO(modele_production(), task="detect")


def _seuil(confidence: float) -> float:
    if not 0 <= confidence <= 1:
        raise ValueError("confidence doit être entre 0 et 1")
    return min(max(confidence, 0.01), 0.99)


def count_image(path: str, confidence: float) -> dict:
    """Détection sur une image : boîtes et nombre de véhicules par classe."""
    seuil = _seuil(confidence)
    if not Path(path).is_file():
        raise ValueError("Image introuvable")
    with _verrou:  # le même modèle sert toutes les requêtes
        r = _yolo_image()(path, conf=seuil, classes=list(CLASSES), device="cpu", verbose=False)[0]
    boxes = [
        {"label": LABELS[int(c)], "confidence": round(float(s), 3),
         "x1": x1, "y1": y1, "x2": x2, "y2": y2, "track_id": None}
        for (x1, y1, x2, y2), s, c in zip(
            r.boxes.xyxy.tolist(), r.boxes.conf.tolist(), r.boxes.cls.tolist())
    ]
    n = Counter(b["label"] for b in boxes)
    return {"boxes": boxes, "counts": {label: n[label] for label in LABELS.values()}}


def count_video(path: str, line: list[int], confidence: float) -> dict:
    """Comptage sur une vidéo. line = [x1, y1, x2, y2] en pixels de la vidéo d'origine.

    Ligne tracée de gauche à droite : « in » = vers le bas (sens 1), « out » = vers le haut (sens 2).
    """
    if len(line) != 4:
        raise ValueError("line = [x1, y1, x2, y2] attendu")
    largeur, hauteur, _, _ = lire_infos(path)
    relative = [min(max(v / t, 0.0), 1.0) for v, t in zip(line, (largeur, hauteur) * 2)]
    r = _compter(path, relative, modele_production(), _seuil(confidence))
    return {
        "total": r.total,
        "by_class": {_EN_ANGLAIS[c]: n for c, n in r.par_classe.items()},
        "by_direction": {"in": r.par_sens["sens_1"], "out": r.par_sens["sens_2"]},
    }
