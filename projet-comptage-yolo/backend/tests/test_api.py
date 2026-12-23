"""Tests de fumée de l'API : santé, connexion, protection des routes, contrats 503."""
import pytest
from fastapi.testclient import TestClient

from app.api.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # « with » lance le démarrage : tables + comptes de démo
        yield c


def token(client, email="user@exemple.ma", password="motdepasse123"):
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
