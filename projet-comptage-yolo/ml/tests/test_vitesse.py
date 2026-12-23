import numpy as np
import pytest
import supervision as sv

from comptage.vitesse import EstimateurVitesse

CARRE = [(0, 0), (1000, 0), (1000, 500), (0, 500)]  # 1 pixel = 0,1 m


def det(x):
    return sv.Detections(xyxy=np.array([[x - 20, 200, x + 20, 250]], float),
                         class_id=np.array([2]), tracker_id=np.array([1]))


def test_vitesse_connue():
    e = EstimateurVitesse(CARRE, 100, 50)
    for i in range(26):  # 100 pixels, donc 10 m, en 1 s
        e.ajouter(det(100 + 4 * i), i / 25)
    assert e.kmh(1) == pytest.approx(36, abs=0.2)


def test_perspective():
    # Route vue de loin : même vitesse réelle, déplacement en pixels différent.
    import cv2
    zone = [(400, 100), (600, 100), (900, 500), (100, 500)]
    e = EstimateurVitesse(zone, 10, 40)
    inverse = np.linalg.inv(e.matrice)
    for i in range(26):  # 20 m en 1 s
        x, y = cv2.perspectiveTransform(np.array([[[5, 10 + 0.8 * i]]], np.float32), inverse)[0, 0]
        e.ajouter(sv.Detections(xyxy=np.array([[x - 5, y - 9, x + 5, y]]),
                                class_id=np.array([2]), tracker_id=np.array([1])), i / 25)
    assert e.kmh(1) == pytest.approx(72, abs=0.5)


def test_trop_court():
    e = EstimateurVitesse(CARRE, 100, 50)
    e.ajouter(det(100), 0)
    assert e.kmh(1) is None


def test_zone_invalide():
    with pytest.raises(ValueError):
        EstimateurVitesse([(0, 0), (10, 10), (10, 0), (0, 10)], 5, 5)
