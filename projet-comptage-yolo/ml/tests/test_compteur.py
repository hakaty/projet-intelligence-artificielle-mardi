import numpy as np
import pytest
import supervision as sv

from comptage import CompteurLigne


def det(x, y=100, ident=1, classe=2):
    return sv.Detections(xyxy=np.array([[x - 10, y - 10, x + 10, y + 10]], float),
                         class_id=np.array([classe]), tracker_id=np.array([ident]),
                         confidence=np.array([0.9]))


def rouler(xs, **k):
    # Ligne verticale tracée de haut en bas, au milieu.
    c = CompteurLigne((100, 0, 100, 200))
    for i, x in enumerate(xs):
        c.ajouter(det(x, **k), i / 25)
    return c


def test_ligne_verticale():
    assert rouler([50, 80, 120, 150]).comptes()["voiture"] == {"sens_1": 0, "sens_2": 1}
    assert rouler([150, 120, 80, 50]).comptes()["voiture"] == {"sens_1": 1, "sens_2": 0}


def test_ligne_horizontale():
    c = CompteurLigne((0, 100, 200, 100))
    for y in (50, 80, 120, 150):  # vers le bas de l'écran
        c.ajouter(det(100, y=y), 0)
    assert c.comptes()["voiture"] == {"sens_1": 1, "sens_2": 0}


def test_pas_de_passage():
    assert rouler([20, 40, 60, 80]).passages() == []


def test_demi_tour_compte_une_seule_fois():
    assert len(rouler([50, 80, 120, 150, 120, 80, 50, 80, 120]).passages()) == 1


def test_passage_hors_du_segment():
    assert rouler([50, 80, 120, 150], y=400).passages() == []


def test_classe_majoritaire():
    c = CompteurLigne((100, 0, 100, 200))
    for x, classe in ((50, 2), (80, 2), (120, 7), (150, 2)):
        c.ajouter(det(x, classe=classe), 0)
    assert c.passages()[0]["classe"] == "voiture"


@pytest.mark.parametrize("classe,nom", [(2, "voiture"), (3, "moto"), (5, "bus"), (7, "camion")])
def test_quatre_classes(classe, nom):
    assert rouler([50, 80, 120], classe=classe).passages()[0]["classe"] == nom


def test_image_vide():
    c = CompteurLigne((100, 0, 100, 200))
    c.ajouter(sv.Detections.empty(), 0)
    assert c.passages() == []
