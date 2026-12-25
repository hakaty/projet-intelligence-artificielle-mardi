"""Contrat entre le modèle (Membre 1 · Hajar) et l'API (Membre 2 · Malak).

L'API appelle count_image et count_video par app/integrations.py.
Les formats sont DetectionOut et CountOut dans backend/app/api/schemas.py :
ne pas les changer sans prévenir Malak.
"""
import os
from collections import Counter, defaultdict
from functools import lru_cache
from pathlib import Path
from statistics import median
from threading import Lock

from ultralytics import YOLO

from .compteur import CLASSES
from .video import count_video as _compter
from .video import lire_infos

LABELS = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}
_EN_ANGLAIS = {CLASSES[c]: label for c, label in LABELS.items()}
_SENS = {"sens_1": "in", "sens_2": "out"}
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


def count_video(path: str, line: list[int], confidence: float,
                annotated_path: str | None = None, on_progress=None,
                speed_zone: dict | None = None) -> dict:
    """Comptage sur une vidéo. line = [x1, y1, x2, y2] en pixels de la vidéo d'origine.

    Ligne tracée de gauche à droite : « in » = vers le bas (sens 1), « out » = vers le haut (sens 2).

    Les trois derniers paramètres sont optionnels :
    annotated_path  où écrire la vidéo annotée (MP4 H.264) ; l'API en fait annotated_video_url
    on_progress     fonction appelée avec l'avancement, entre 0 et 1
    speed_zone      BE14, voir zone_vitesse dans video.py ; ajoute speed_kmh au résultat

    Champs en plus de CountOut : voir docs/integration-front.md, section Résultats.
    """
    if len(line) != 4:
        raise ValueError("line = [x1, y1, x2, y2] attendu")
    largeur, hauteur, fps, nb_images = lire_infos(path)
    relative = [min(max(v / t, 0.0), 1.0) for v, t in zip(line, (largeur, hauteur) * 2)]
    r = _compter(path, relative, modele_production(), _seuil(confidence),
                 sortie=annotated_path, progression=on_progress, zone_vitesse=speed_zone)
    resultat = {
        "total": r.total,
        "by_class": {_EN_ANGLAIS[c]: n for c, n in r.par_classe.items()},
        "by_direction": {"in": r.par_sens["sens_1"], "out": r.par_sens["sens_2"]},
        "by_class_direction": {
            _EN_ANGLAIS[c]: {"in": n["sens_1"], "out": n["sens_2"]} for c, n in r.detail.items()},
        "passages": [
            {"t_s": p["temps_s"], "label": _EN_ANGLAIS[p["classe"]], "direction": _SENS[p["sens"]]}
            for p in r.passages],
        "duration_s": round((nb_images or r.images_traitees) / fps, 2),
        "processing_s": r.duree_traitement_s,
    }
    vitesses = defaultdict(list)
    for p in r.passages:
        if p.get("vitesse_kmh") is not None:
            vitesses[_EN_ANGLAIS[p["classe"]]].append(p["vitesse_kmh"])
    if vitesses:
        resultat["speed_kmh"] = {c: round(median(v), 1) for c, v in vitesses.items()}
    return resultat
