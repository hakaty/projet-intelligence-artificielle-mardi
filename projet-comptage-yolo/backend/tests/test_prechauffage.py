"""Préchauffage de l'assistant au démarrage : thread de fond, ASSISTANT_PRECHAUFFAGE=0 le désactive."""
import threading

from fastapi.testclient import TestClient

from app.api import main as main_module
from app.api.main import app


def test_desactive_ne_lance_pas_de_prechauffage(monkeypatch):
    monkeypatch.setenv("ASSISTANT_PRECHAUFFAGE", "0")
    appele = []
    monkeypatch.setattr(main_module, "prechauffer_assistant", lambda: appele.append(1))
    with TestClient(app) as c:
        assert c.get("/health").status_code == 200
    assert appele == []


def test_actif_lance_un_thread_demon_sans_bloquer_le_demarrage_ni_health(monkeypatch):
    monkeypatch.setenv("ASSISTANT_PRECHAUFFAGE", "1")
    continuer = threading.Event()
    lance = threading.Event()

    def faux_prechauffage():
        lance.set()
        continuer.wait(timeout=2)

    monkeypatch.setattr(main_module, "prechauffer_assistant", faux_prechauffage)
    try:
        with TestClient(app) as c:
            # Le démarrage n'a pas attendu la fin du (faux) préchauffage : /health répond déjà.
            assert c.get("/health").status_code == 200
            assert lance.wait(timeout=2)  # le thread a bien démarré
    finally:
        continuer.set()
