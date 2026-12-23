import pytest

from comptage import count_video
from comptage.evaluation import erreur_comptage
from scripts.preparer_donnees import convertir


def detail(voiture=0, camion=0):
    vide = {"sens_1": 0, "sens_2": 0}
    return {"voiture": vide | {"sens_1": voiture}, "moto": vide, "bus": vide,
            "camion": vide | {"sens_1": camion}}


def test_erreur():
    e = erreur_comptage(detail(voiture=9), {("voiture", "sens_1"): 10})
    assert e == {"erreur_totale_pct": 10, "erreur_detaillee_pct": 10}


def test_erreurs_qui_se_compensent():
    e = erreur_comptage(detail(voiture=8, camion=2), {("voiture", "sens_1"): 10})
    assert e == {"erreur_totale_pct": 0, "erreur_detaillee_pct": 40}


def test_conversion_ua_detrac():
    assert convertir("0 .1 .2 .3 .4\n1 1 1 1 1\n2 1 1 1 1\n3 1 1 1 1") == \
        "7 .1 .2 .3 .4\n2 1 1 1 1\n2 1 1 1 1\n5 1 1 1 1"


@pytest.mark.parametrize("ligne", [(0, 0, 1), (0, 0, 2, 1), (.5, .5, .5, .5)])
def test_ligne_invalide(ligne):
    with pytest.raises(ValueError):
        count_video("x.mp4", ligne)


def test_video_illisible(tmp_path):
    faux = tmp_path / "faux.mp4"
    faux.write_text("pas une video")
    with pytest.raises(ValueError):
        count_video(faux, (0, .5, 1, .5))


def test_changements_identifiant(tmp_path, monkeypatch):
    import numpy as np
    import supervision as sv

    from comptage import evaluation

    def faux_suivi(video, modele):
        for i, ident in enumerate([1, 1, 2, 2]):  # l'identifiant change une fois
            yield i, None, sv.Detections(xyxy=np.array([[10., 10, 50, 50]]),
                                         tracker_id=np.array([ident]))

    monkeypatch.setattr(evaluation, "suivre", faux_suivi)
    mot = tmp_path / "gt.txt"
    mot.write_text("\n".join(f"{i},7,10,10,40,40,1,1,1" for i in range(1, 5)))
    assert evaluation.changements_identifiant("v", mot, "m") == 1
