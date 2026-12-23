"""Métriques : mAP, erreur de comptage, changements d'identifiant."""
import csv
from collections import defaultdict

import motmetrics as mm
import numpy as np
import supervision as sv
from ultralytics import YOLO

from .compteur import CLASSES, SENS
from .video import suivre


def mesurer_map(modele, data_yaml, imgsz=640) -> dict:
    m = YOLO(str(modele), task="detect").val(
        data=str(data_yaml), imgsz=imgsz, classes=list(CLASSES), device="cpu", batch=1,
        plots=False, verbose=False, project="sorties", name="val", exist_ok=True)
    res = {"map50": float(m.box.map50), "map50_95": float(m.box.map),
           "precision": float(m.box.mp), "rappel": float(m.box.mr)}
    for i, c in enumerate(m.box.ap_class_index):
        res[f"map50_{CLASSES[int(c)]}"] = float(m.box.ap50[i])
    return res


def lire_comptages(chemin) -> dict:
    """CSV video,classe,sens,nombre -> {video: {(classe, sens): nombre}}"""
    verite = defaultdict(dict)
    with open(chemin, encoding="utf-8-sig", newline="") as f:
        for ligne in csv.DictReader(f):
            if ligne["classe"] not in CLASSES.values() or ligne["sens"] not in SENS:
                raise ValueError(f"Ligne invalide dans {chemin} : {ligne}")
            verite[ligne["video"]][ligne["classe"], ligne["sens"]] = int(ligne["nombre"])
    return dict(verite)


def erreur_comptage(detail: dict, verite: dict) -> dict:
    """Erreur en %. « totale » suit le cahier ; « detaillee » repère les erreurs qui se compensent."""
    manuel = sum(verite.values())
    if manuel == 0:
        raise ValueError("Le comptage manuel est à 0 : choisir une vidéo avec des passages.")
    auto = sum(n for v in detail.values() for n in v.values())
    ecarts = sum(abs(detail[c][s] - verite.get((c, s), 0)) for c in detail for s in SENS)
    return {"erreur_totale_pct": 100 * abs(auto - manuel) / manuel,
            "erreur_detaillee_pct": 100 * ecarts / manuel}


def changements_identifiant(video, fichier_mot, modele, **reglages) -> int:
    """Compare le suivi à une annotation au format MOT 1.1 (export de CVAT)."""
    verite = defaultdict(list)
    for v in np.loadtxt(fichier_mot, delimiter=",", ndmin=2):
        verite[int(v[0]) - 1].append(v[1:6])
    acc = mm.MOTAccumulator(auto_id=True)
    for numero, _, det in suivre(video, modele, **reglages):
        v = np.array(verite.get(numero, [])).reshape(-1, 5)
        reelles = np.hstack([v[:, 1:3], v[:, 1:3] + v[:, 3:5]])
        ids = [] if det.tracker_id is None else det.tracker_id
        distances = np.full((len(v), len(ids)), np.nan)
        if len(v) and len(ids):
            iou = sv.box_iou_batch(reelles, det.xyxy)
            distances = np.where(iou >= 0.5, 1 - iou, np.nan)  # NaN = pas de correspondance
        acc.update(v[:, 0], ids, distances)
    return int(mm.metrics.create().compute(acc, metrics=["num_switches"])["num_switches"].iloc[0])
