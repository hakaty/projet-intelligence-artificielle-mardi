"""Tests de fumée de l'API : santé, connexion, protection des routes, contrats 503."""
import os
import sys
import types

import pytest
from fastapi.testclient import TestClient

from app.api.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # « with » lance le démarrage : tables + comptes de démo
        yield c


def token(client, email="user@exemple.ma", password=None):
    if password is None:
        password = os.environ["DEMO_PASSWORD"]
    r = client.post("/auth/token", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_mauvais_mot_de_passe(client):
    r = client.post("/auth/token", data={"username": "user@exemple.ma", "password": "faux"})
    assert r.status_code == 401


def test_route_protegee_sans_jeton(client):
    assert client.get("/v1/me").status_code == 401


def test_admin_interdit_a_un_utilisateur(client):
    assert client.get("/v1/admin/users", headers=token(client)).status_code == 403


def test_admin_autorise(client):
    headers = token(client, "admin@exemple.ma")
    assert client.get("/v1/admin/users", headers=headers).status_code == 200


def test_rag_repond_503_tant_que_membre_4_n_a_pas_livre(client):
    r = client.post("/v1/rag/ask", json={"question": "Vitesse en ville ?"}, headers=token(client))
    assert r.status_code == 503


def test_run_job_accepte_le_dict_du_membre_1(client, monkeypatch, tmp_path):
    """Le modèle de Hajar renvoie un dict : le job doit finir en « done »."""
    monkeypatch.setitem(
        sys.modules,
        "comptage.inference",
        types.SimpleNamespace(
            count_video=lambda path, line, confidence, annotated_path=None, on_progress=None: {
                "total": 3,
                "by_class": {"car": 2, "motorcycle": 0, "bus": 1, "truck": 0},
                "by_direction": {"in": 2, "out": 1},
            }
        ),
    )
    video = tmp_path / "v.mp4"
    video.write_bytes(b"0")
    r = client.post(
        "/v1/count/video",
        headers=token(client),
        files={"file": ("v.mp4", video.read_bytes(), "video/mp4")},
        data={"line": "[0, 100, 640, 100]", "confidence": "0.5"},
    )
    assert r.status_code == 202, r.text
    job = client.get(f"/v1/jobs/{r.json()['job_id']}", headers=token(client)).json()
    assert job["status"] == "done", job
    assert job["result"]["total"] == 3
