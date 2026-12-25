import subprocess
import sys
import types
from pathlib import Path

import httpx
import pytest
from app.api.schemas import CameraOut, DetectionOut
from app.integrations import IntegrationUnavailable

from assistant import cameras

LISTE = [
    {"ID": "R11_002", "Name": "I-495 @ 48th St", "RoadwayName": "I-495", "DirectionOfTravel": "Eastbound",
     "VideoUrl": "https://flux.test/a.m3u8", "Disabled": False, "Blocked": False},
    {"ID": "X1", "Name": "Hors service", "VideoUrl": "https://flux.test/b.m3u8", "Disabled": True},
    {"ID": "X2", "Name": "Sans vidéo", "VideoUrl": None},
    {"ID": "X3", "Name": "Fichier local", "VideoUrl": "file:///etc/passwd"},
]


@pytest.fixture
def api511(monkeypatch):
    monkeypatch.setenv("NY511_API_KEY", "cle-de-test")
    etat = {"appels": 0, "reponse": lambda r: httpx.Response(200, json=LISTE, request=r)}

    def get(url, params, timeout):
        etat["appels"] += 1
        assert params["key"] == "cle-de-test"
        return etat["reponse"](httpx.Request("GET", url, params=params))

    monkeypatch.setattr(httpx, "get", get)
    return etat


def test_liste_filtree_et_en_cache(api511):
    attendu = [{"id": "R11_002", "name": "I-495 @ 48th St", "location": "I-495 · Eastbound"}]
    assert cameras.list_cameras() == attendu == cameras.list_cameras()
    CameraOut.model_validate(attendu[0])
    assert api511["appels"] == 1


def test_ancienne_liste_si_511ny_tombe(api511):
    cameras.list_cameras()
    cameras._cache["heure"] -= 4000
    api511["reponse"] = lambda r: httpx.Response(500, request=r)
    assert len(cameras.list_cameras()) == 1


def test_dix_appels_par_minute_au_plus(api511):
    api511["reponse"] = lambda r: httpx.Response(500, request=r)
    for _ in range(12):
        with pytest.raises(IntegrationUnavailable):
            cameras.list_cameras()
    assert api511["appels"] == 10


def test_la_cle_n_apparait_jamais_dans_une_erreur(api511):
    def panne(requete):
        raise httpx.ConnectError(f"échec sur {requete.url}", request=requete)

    api511["reponse"] = panne
    with pytest.raises(IntegrationUnavailable) as e:
        cameras.list_cameras()
    assert "cle-de-test" not in str(e.value)
    assert e.value.__suppress_context__  # la trace n'affiche pas l'erreur d'origine


def test_sans_cle():
    with pytest.raises(IntegrationUnavailable, match="NY511_API_KEY"):
        cameras.list_cameras()


@pytest.fixture
def modele(monkeypatch):
    """Faux modèle de Hajar : la troisième image contient deux véhicules, les autres un."""
    def count_image(chemin, confiance):
        n = 2 if Path(chemin).stem == "03" else 1
        boite = {"label": "car", "confidence": 0.9, "x1": 1, "y1": 2, "x2": 3, "y2": 4, "track_id": None}
        return {"boxes": [boite] * n, "counts": {"car": n, "motorcycle": 0, "bus": 0, "truck": 0}}

    module = types.ModuleType("comptage.inference")
    module.count_image = count_image
    monkeypatch.setitem(sys.modules, "comptage", types.ModuleType("comptage"))
    monkeypatch.setitem(sys.modules, "comptage.inference", module)


def test_capture_garde_l_image_la_plus_chargee_puis_supprime_tout(api511, modele, monkeypatch):
    dossiers = []

    def run(commande, **k):
        motif = Path(commande[-1])
        dossiers.append(motif.parent)
        assert "https://flux.test/a.m3u8" in commande and commande[commande.index("-t") + 1] == "20"
        for n in range(1, 6):
            (motif.parent / f"{n:02d}.jpg").write_bytes(b"x")
        return subprocess.CompletedProcess(commande, 0, "", "")

    monkeypatch.setattr(subprocess, "run", run)
    r = cameras.capture_camera("R11_002", 20)
    DetectionOut.model_validate(r)
    assert r["counts"]["car"] == 2 == len(r["boxes"])
    assert not dossiers[0].exists()


def test_flux_muet_camera_inconnue_duree_invalide(api511, modele, monkeypatch):
    monkeypatch.setattr(subprocess, "run", lambda c, **k: subprocess.CompletedProcess(c, 1, "", "404"))
    with pytest.raises(IntegrationUnavailable, match="flux"):
        cameras.capture_camera("R11_002", 20)
    with pytest.raises(IntegrationUnavailable, match="inconnue"):
        cameras.capture_camera("X1", 20)
    with pytest.raises(ValueError):
        cameras.capture_camera("R11_002", 90)
