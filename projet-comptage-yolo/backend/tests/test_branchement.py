"""Tests du branchement : résultats détaillés, vidéo annotée, RAG, corpus et comptes."""
import json
import sys
import types
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.main import app
from app.api.ratelimit import _hits
from app.api.security import DEMO_PASSWORD
from app.db import CountResult, SessionLocal, User


@pytest.fixture
def client():
    _hits.clear()
    with TestClient(app) as c:
        yield c
    _hits.clear()


def token(client, email="user@exemple.ma", password=None):
    r = client.post(
        "/auth/token",
        data={"username": email, "password": password or DEMO_PASSWORD},
    )
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _fake_video_job(monkeypatch, client, count_video):
    monkeypatch.setitem(
        sys.modules,
        "comptage.inference",
        types.SimpleNamespace(count_video=count_video),
    )
    r = client.post(
        "/v1/count/video",
        headers=token(client),
        files={"file": ("v.mp4", b"0", "video/mp4")},
        data={"line": "[0, 100, 640, 100]", "confidence": "0.5"},
    )
    assert r.status_code == 202, r.text
    return r.json()["job_id"]


def test_resultats_detailes_et_video_annotee(client, monkeypatch):
    progressions = []

    def faux_count_video(path, line, confidence, annotated_path=None, on_progress=None):
        Path(annotated_path).write_bytes(b"MP4-ANNOTE")
        for p in (0.0, 0.3, 0.6, 1.0):
            if on_progress:
                on_progress(p)
                progressions.append(p)
        return {
            "total": 3,
            "by_class": {"car": 2, "bus": 1},
            "by_direction": {"in": 2, "out": 1},
            "by_class_direction": {"car": {"in": 2, "out": 0}, "bus": {"in": 0, "out": 1}},
            "passages": [{"t_s": 1.8, "label": "bus", "direction": "out"}],
            "duration_s": 12.5,
            "processing_s": 2.1,
            "speed_kmh": {"bus": 30.0},
        }

    job_id = _fake_video_job(monkeypatch, client, faux_count_video)
    job = client.get(f"/v1/jobs/{job_id}", headers=token(client)).json()
    assert job["status"] == "done", job
    assert len(progressions) == 4
    result = job["result"]
    assert result["by_class_direction"] == {
        "car": {"in": 2, "out": 0},
        "bus": {"in": 0, "out": 1},
    }
    assert result["passages"] == [{"t_s": 1.8, "label": "bus", "direction": "out"}]
    assert result["duration_s"] == 12.5
    assert result["processing_s"] == 2.1
    assert result["speed_kmh"] == {"bus": 30.0}
    assert result["annotated_video_url"] == f"/v1/jobs/{job_id}/video"

    video = client.get(f"/v1/jobs/{job_id}/video", headers=token(client))
    assert video.status_code == 200
    assert video.content == b"MP4-ANNOTE"
    assert client.get(f"/v1/jobs/{job_id}/video").status_code == 401

    with SessionLocal() as db:
        row = db.scalar(select(CountResult).where(CountResult.job_id == job_id))
        extras = json.loads(row.extras)
    assert extras["duration_s"] == 12.5
    assert "annotated_video_url" not in extras


def test_video_annotee_interdite_a_un_autre_compte_et_404_si_purgee(client, monkeypatch):
    def faux_count_video(path, line, confidence, annotated_path=None, on_progress=None):
        Path(annotated_path).write_bytes(b"MP4")
        return {"total": 1, "by_class": {"car": 1}, "by_direction": {"in": 1, "out": 0}}

    job_id = _fake_video_job(monkeypatch, client, faux_count_video)
    other = token(client, "admin@exemple.ma")
    assert client.get(f"/v1/jobs/{job_id}/video", headers=other).status_code == 200
    with SessionLocal() as db:
        row = db.scalar(select(CountResult).where(CountResult.job_id == job_id))
        row.annotated_path = "/tmp/inexistant.mp4"
        db.commit()
    assert client.get(f"/v1/jobs/{job_id}/video", headers=token(client)).status_code == 404


def test_transcription_vocale(client, monkeypatch):
    paths = []

    def faux_transcribe(path):
        paths.append(path)
        return {"text": "Vitesse en agglomération ?", "language": "fr"}

    monkeypatch.setitem(
        sys.modules, "assistant.voice", types.SimpleNamespace(transcribe=faux_transcribe)
    )
    r = client.post(
        "/v1/rag/transcribe",
        headers=token(client),
        files={"file": ("note.webm", b"audio", "audio/webm")},
    )
    assert r.status_code == 200, r.text
    assert r.json() == {"text": "Vitesse en agglomération ?", "language": "fr"}
    assert not Path(paths[0]).exists()

    monkeypatch.setitem(
        sys.modules,
        "assistant.voice",
        types.SimpleNamespace(transcribe=lambda path: (_ for _ in ()).throw(ValueError("Audio trop long"))),
    )
    r = client.post(
        "/v1/rag/transcribe",
        headers=token(client),
        files={"file": ("note.webm", b"audio", "audio/webm")},
    )
    assert r.status_code == 422, r.text

    r = client.post(
        "/v1/rag/transcribe",
        headers=token(client),
        files={"file": ("gros.webm", b"x" * (5 * 1024 * 1024 + 1), "audio/webm")},
    )
    assert r.status_code == 413, r.text


def test_transcription_module_absent_503(client, monkeypatch):
    monkeypatch.delitem(sys.modules, "assistant.voice", raising=False)
    monkeypatch.setattr("builtins.__import__", _import_sans_voice)
    r = client.post(
        "/v1/rag/transcribe",
        headers=token(client),
        files={"file": ("note.webm", b"audio", "audio/webm")},
    )
    assert r.status_code == 503, r.text


def _import_sans_voice(name, *args, **kwargs):
    if name.startswith("assistant.voice"):
        raise ImportError("assistant.voice non livré")
    return _REAL_IMPORT(name, *args, **kwargs)


_REAL_IMPORT = __import__


def test_corpus_admin(client, monkeypatch):
    doc = {"id": "loi-52-05", "name": "Loi 52-05", "status": "indexed", "passages": 12}
    calls = []

    def add_document(path, name):
        calls.append((Path(path).read_bytes(), name))
        return {**doc, "id": "ajoute", "name": name}

    fake = types.SimpleNamespace(
        list_documents=lambda: [doc],
        add_document=add_document,
        delete_document=lambda doc_id: calls.append(("delete", doc_id)),
        reindex=lambda: {"state": "running"},
        status=lambda: {"state": "idle"},
        quality=lambda: {"faithfulness": 0.96},
    )
    monkeypatch.setitem(sys.modules, "assistant.corpus_admin", fake)
    admin = token(client, "admin@exemple.ma")
    user = token(client)

    assert client.get("/v1/rag/documents", headers=user).status_code == 403
    r = client.get("/v1/rag/documents", headers=admin)
    assert r.status_code == 200 and r.json() == [doc]

    r = client.post(
        "/v1/rag/documents",
        headers=admin,
        files={"file": ("loi.pdf", b"%PDF", "application/pdf")},
        data={"name": "Loi"},
    )
    assert r.status_code == 201 and r.json()["name"] == "Loi"
    assert calls[0] == (b"%PDF", "Loi")

    assert client.delete("/v1/rag/documents/loi-52-05", headers=admin).status_code == 204
    assert ("delete", "loi-52-05") in calls
    r = client.post("/v1/rag/documents/reindex", headers=admin)
    assert r.status_code == 202 and r.json() == {"state": "running"}
    r = client.get("/v1/rag/status", headers=admin)
    assert r.json() == {"state": "idle", "quality": {"faithfulness": 0.96}}

    fake.delete_document = lambda doc_id: (_ for _ in ()).throw(KeyError(doc_id))
    assert client.delete("/v1/rag/documents/inconnu", headers=admin).status_code == 404
    fake.add_document = lambda path, name: (_ for _ in ()).throw(ValueError("Format invalide"))
    r = client.post(
        "/v1/rag/documents",
        headers=admin,
        files={"file": ("x.exe", b"x")},
    )
    assert r.status_code == 422
    fake.reindex = lambda: (_ for _ in ()).throw(RuntimeError("En cours"))
    assert client.post("/v1/rag/documents/reindex", headers=admin).status_code == 409


def test_comptes_admin_et_protections(client):
    admin = token(client, "admin@exemple.ma")
    with SessionLocal() as db:
        admin_id = db.query(User).filter(User.email == "admin@exemple.ma").one().id
        user_id = db.query(User).filter(User.email == "user@exemple.ma").one().id

    r = client.post(
        "/v1/admin/users",
        headers=admin,
        json={"email": "hajar@exemple.ma", "password": "motdepasse1", "role": "user"},
    )
    assert r.status_code == 201, r.text
    new_id = r.json()["id"]
    assert r.json()["active"] is True

    r = client.patch(f"/v1/admin/users/{new_id}", headers=admin, json={"active": False})
    assert r.status_code == 200 and r.json()["active"] is False
    assert (
        client.post(
            "/auth/token",
            data={"username": "hajar@exemple.ma", "password": "motdepasse1"},
        ).status_code
        == 401
    )

    r = client.post(f"/v1/admin/users/{new_id}/reset-password", headers=admin)
    assert r.status_code == 200 and len(r.json()["password"]) >= 8
    password = r.json()["password"]
    assert client.patch(f"/v1/admin/users/{new_id}", headers=admin, json={"active": True}).status_code == 200
    r = client.post(
        "/auth/token",
        data={"username": "hajar@exemple.ma", "password": password},
    )
    assert r.status_code == 200

    assert client.patch(f"/v1/admin/users/{admin_id}", headers=admin, json={"active": False}).status_code == 409
    assert client.delete(f"/v1/admin/users/{admin_id}", headers=admin).status_code == 409
    assert client.post(f"/v1/admin/users/{admin_id}/reset-password", headers=admin).status_code == 409
    assert client.patch(f"/v1/admin/users/{admin_id}", headers=admin, json={"role": "user"}).status_code == 409
    assert client.delete(f"/v1/admin/users/{new_id}", headers=admin).status_code == 204
    assert client.delete(f"/v1/admin/users/{user_id}", headers=token(client)).status_code == 403
