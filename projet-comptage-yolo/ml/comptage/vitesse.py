"""Vitesse estimée (option BE14). Ordre de grandeur seulement, pas une mesure légale."""
from collections import defaultdict

import cv2
import numpy as np

DUREE_MIN_S = 0.4


class EstimateurVitesse:
    """Convertit les pixels en mètres à partir d'un rectangle connu sur la route.

    points      4 coins du rectangle vus dans l'image, en pixels, dans l'ordre :
                haut gauche, haut droite, bas droite, bas gauche
    largeur_m   distance réelle entre les coins gauche et droite
    longueur_m  distance réelle entre les coins haut et bas
    """

    def __init__(self, points, largeur_m: float, longueur_m: float):
        self.zone = np.array(points, np.float32)
        if self.zone.shape != (4, 2) or not cv2.isContourConvex(self.zone):
            raise ValueError("La zone de mesure doit avoir 4 coins, dans l'ordre du tour.")
        if largeur_m <= 0 or longueur_m <= 0:
            raise ValueError("Les distances en mètres doivent être positives.")
        reel = np.array([[0, 0], [largeur_m, 0], [largeur_m, longueur_m], [0, longueur_m]], np.float32)
        self.matrice = cv2.getPerspectiveTransform(self.zone, reel)
        self._positions = defaultdict(list)

    def ajouter(self, detections, temps_s: float) -> None:
        if detections.tracker_id is None:
            return
        for (x1, _, x2, y2), ident in zip(detections.xyxy, detections.tracker_id):
            # Le bas de la boîte touche la route : c'est le seul point valable.
            point = (float(x1 + x2) / 2, float(y2))
            if cv2.pointPolygonTest(self.zone, point, False) < 0:
                continue
            x, y = cv2.perspectiveTransform(np.array([[point]], np.float32), self.matrice)[0, 0]
            self._positions[int(ident)].append((temps_s, float(x), float(y)))

    def kmh(self, ident: int) -> float | None:
        """Vitesse moyenne dans la zone, ou None si le véhicule y reste trop peu."""
        p = np.array(self._positions.get(ident, []))
        if len(p) < 3 or p[-1, 0] - p[0, 0] < DUREE_MIN_S:
            return None
        # Une droite sur toutes les positions atténue le tremblement des boîtes.
        vx, vy = np.polyfit(p[:, 0] - p[0, 0], p[:, 1:], 1)[0]
        return round(float(np.hypot(vx, vy)) * 3.6, 1)
