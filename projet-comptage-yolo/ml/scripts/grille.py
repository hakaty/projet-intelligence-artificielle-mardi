"""Affiche une grille de 0 à 1 sur une image de la vidéo, pour choisir la ligne."""
import sys
from pathlib import Path

import cv2

video = Path(sys.argv[1])
ok, image = cv2.VideoCapture(str(video)).read()
if not ok:
    sys.exit(f"Vidéo illisible : {video}")
h, w = image.shape[:2]
for i in range(1, 10):
    x, y = w * i // 10, h * i // 10
    cv2.line(image, (x, 0), (x, h), (0, 255, 255), 1)
    cv2.line(image, (0, y), (w, y), (0, 255, 255), 1)
    for texte, pos in ((f"x={i/10}", (x + 3, 16)), (f"y={i/10}", (3, y - 4))):
        cv2.putText(image, texte, pos, cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3)
        cv2.putText(image, texte, pos, cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 1)
Path("sorties").mkdir(exist_ok=True)
sortie = Path("sorties") / f"grille_{video.stem}.jpg"
cv2.imencode(".jpg", image)[1].tofile(str(sortie))
print("Ouvrir :", sortie)
