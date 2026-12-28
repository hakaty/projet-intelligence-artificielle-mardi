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

LISTE_CALTRANS = {"data": [
    {"cctv": {"index": "196", "inService": "true",
              "location": {"locationName": "I-110 : (196) Avenue 26 Off Ramp", "route": "I-110",
                            "direction": "South", "nearbyPlace": "Cypress Park", "county": "LOS ANGELES"},
              "imageData": {"streamingVideoURL": "https://wzmedia.dot.ca.gov/D7/CCTV-196.stream/playlist.m3u8"}}},
    {"cctv": {"index": "200", "inService": "false",
              "location": {"locationName": "Hors service", "route": "I-5", "direction": "North",
                            "nearbyPlace": "X"},
              "imageData": {"streamingVideoURL": "https://wzmedia.dot.ca.gov/D7/CCTV-200.stream/playlist.m3u8"}}},
    {"cctv": {"index": "201", "inService": "true",
              "location": {"locationName": "Flux non https", "route": "I-5", "direction": "North"},
              "imageData": {"streamingVideoURL": "http://wzmedia.dot.ca.gov/D7/CCTV-201.stream/playlist.m3u8"}}},
]}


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


@pytest.fixture
def api_caltrans(monkeypatch):
    monkeypatch.delenv("NY511_API_KEY", raising=False)
    url_liste = cameras.URL_CALTRANS.format(district="7")
    etat = {"appels": 0, "reponse": lambda r: httpx.Response(200, json=LISTE_CALTRANS, request=r),
            "flux_morts": set()}

    def get(url, timeout, **_):
        requete = httpx.Request("GET", url)
        if url == url_liste:
            etat["appels"] += 1
            return etat["reponse"](requete)
        return httpx.Response(404 if url in etat["flux_morts"] else 200, request=requete)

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


def test_sans_cle_bascule_caltrans(api_caltrans):
    assert cameras.source() == "Caltrans"
    attendu = [{"id": "CT7-196", "name": "I-110 : (196) Avenue 26 Off Ramp",
                "location": "I-110 · South · Cypress Park"}]
    assert cameras.list_cameras() == attendu
    CameraOut.model_validate(attendu[0])
    assert api_caltrans["appels"] == 1


def test_caltrans_normalise_les_champs_et_prefixe_lid(api_caltrans):
    camera = cameras.list_cameras()[0]
    assert camera["id"] == "CT7-196"
    assert camera["location"] == "I-110 · South · Cypress Park"


def test_caltrans_filtre_hors_service_et_flux_non_https(api_caltrans):
    noms = [c["name"] for c in cameras.list_cameras()]
    assert noms == ["I-110 : (196) Avenue 26 Off Ramp"]


def test_caltrans_en_panne(api_caltrans):
    api_caltrans["reponse"] = lambda r: httpx.Response(500, request=r)
    with pytest.raises(IntegrationUnavailable):
        cameras.list_cameras()


def test_caltrans_exclut_les_flux_morts(api_caltrans):
    """« En service » côté Caltrans n'empêche pas un flux mort (404) : exclu de la liste."""
    extra = {"data": LISTE_CALTRANS["data"] + [
        {"cctv": {"index": "400", "inService": "true",
                  "location": {"locationName": "I-5 : flux mort", "route": "I-5", "direction": "North"},
                  "imageData": {"streamingVideoURL": "https://wzmedia.dot.ca.gov/D7/CCTV-400.stream/playlist.m3u8"}}},
    ]}
    api_caltrans["reponse"] = lambda r: httpx.Response(200, json=extra, request=r)
    api_caltrans["flux_morts"].add("https://wzmedia.dot.ca.gov/D7/CCTV-400.stream/playlist.m3u8")
    assert [c["id"] for c in cameras.list_cameras()] == ["CT7-196"]


def test_caltrans_plafond_40_flux_vivants(api_caltrans):
    data = {"data": [
        {"cctv": {"index": str(i), "inService": "true",
                  "location": {"locationName": f"Cam {i}", "route": "I-5", "direction": "North"},
                  "imageData": {"streamingVideoURL": f"https://wzmedia.dot.ca.gov/D7/CCTV-{i}.stream/playlist.m3u8"}}}
        for i in range(50)
    ]}
    api_caltrans["reponse"] = lambda r: httpx.Response(200, json=data, request=r)
    assert len(cameras.list_cameras()) == 40


def test_caltrans_zero_flux_vivant_indisponible(api_caltrans):
    api_caltrans["flux_morts"].add("https://wzmedia.dot.ca.gov/D7/CCTV-196.stream/playlist.m3u8")
    with pytest.raises(IntegrationUnavailable, match="Aucune caméra"):
        cameras.list_cameras()


def test_verification_des_flux_hors_limite_10_par_minute(api_caltrans):
    """Seule la liste compte dans la limite 10 appels/min, pas chaque vérification de flux."""
    cameras.list_cameras()
    assert api_caltrans["appels"] == 1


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


def test_record_clip_ecrit_le_fichier_sans_reencodage(api511, monkeypatch, tmp_path):
    def run(commande, **k):
        assert "-c:v" in commande and commande[commande.index("-c:v") + 1] == "copy"
        Path(commande[-1]).write_bytes(b"x" * 20_000)
        return subprocess.CompletedProcess(commande, 0, "", "")

    monkeypatch.setattr(subprocess, "run", run)
    dest = tmp_path / "extrait.mp4"
    assert cameras.record_clip("R11_002", 20, dest) == dest
    assert dest.is_file()


def test_record_clip_fichier_trop_petit_indisponible(api511, monkeypatch, tmp_path):
    def run(commande, **k):
        Path(commande[-1]).write_bytes(b"x" * 100)
        return subprocess.CompletedProcess(commande, 0, "", "")

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(IntegrationUnavailable, match="flux"):
        cameras.record_clip("R11_002", 20, tmp_path / "extrait.mp4")


def test_record_clip_camera_inconnue_et_duree_invalide(api511, tmp_path):
    with pytest.raises(IntegrationUnavailable, match="inconnue"):
        cameras.record_clip("X1", 20, tmp_path / "extrait.mp4")
    with pytest.raises(ValueError):
        cameras.record_clip("R11_002", 90, tmp_path / "extrait.mp4")
