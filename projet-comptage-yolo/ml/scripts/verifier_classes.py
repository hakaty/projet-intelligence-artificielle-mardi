"""Vérifie à quoi correspond chaque numéro de classe d'UA-DETRAC.

Compare les annotations d'origine (non converties) avec ce que YOLO voit au même endroit.
"""
import random
from collections import Counter, defaultdict
from pathlib import Path

import cv2
import numpy as np
import supervision as sv
from ultralytics import YOLO

from comptage import CLASSES

SOURCE = Path("data/ua_detrac/test")
images = sorted((SOURCE / "images").iterdir())
images = random.Random(1).sample(images, min(100, len(images)))
modele = YOLO("yolo11n.pt")
vus, aires, exemple = defaultdict(Counter), defaultdict(list), None

for chemin in images:
    image = cv2.imdecode(np.fromfile(chemin, np.uint8), cv2.IMREAD_COLOR)
    h, w = image.shape[:2]
    lignes = (SOURCE / "labels" / f"{chemin.stem}.txt").read_text().splitlines()
    vrais = np.array([l.split()[:5] for l in lignes if l.strip()], float).reshape(-1, 5)
    if not len(vrais):
        continue
    x, y, bw, bh = vrais[:, 1:].T
    boites = np.stack([(x - bw / 2) * w, (y - bh / 2) * h, (x + bw / 2) * w, (y + bh / 2) * h], 1)
    r = modele(image, classes=list(CLASSES), conf=0.25, device="cpu", verbose=False)[0].boxes
    predites, classes = r.xyxy.numpy(), r.cls.numpy().astype(int)
    iou = sv.box_iou_batch(boites, predites) if len(predites) else np.zeros((len(boites), 1))
    for i, numero in enumerate(vrais[:, 0].astype(int)):
        j = int(iou[i].argmax())
        vus[numero][CLASSES[classes[j]] if iou[i, j] >= 0.5 else "rien"] += 1
        aires[numero].append(100 * bw[i] * bh[i])
    nb = len(set(vrais[:, 0]))
    if exemple is None or nb > exemple[0]:
        dessin = image.copy()
        for (x1, y1, x2, y2), numero in zip(boites.astype(int).tolist(), vrais[:, 0].astype(int)):
            cv2.rectangle(dessin, (x1, y1), (x2, y2), (0, 0, 255), 2)
            cv2.putText(dessin, str(numero), (x1 + 3, y1 + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
        exemple = (nb, dessin)

colonnes = [*CLASSES.values(), "rien"]
print("\nnumero | total | " + " | ".join(f"{c:>7}" for c in colonnes) + " | taille moyenne (% image)")
for numero in sorted(vus):
    v = vus[numero]
    print(f"{numero:>6} | {sum(v.values()):>5} | " + " | ".join(f"{v[c]:>7}" for c in colonnes)
          + f" | {np.mean(aires[numero]):.2f}")
Path("sorties").mkdir(exist_ok=True)
cv2.imencode(".jpg", exemple[1])[1].tofile("sorties/verif_classes.jpg")
print("\nImage à regarder : sorties/verif_classes.jpg")
