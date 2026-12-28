"""POST /v1/cameras/{id}/record : même pipeline que /v1/count/video, à partir d'une caméra."""
import sys
import types
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api import routes
from app.api.main import app
from app.api.schemas import CameraOut
from app.integrations import IntegrationUnavailable

FAUX_MP4 = b"\x00\x00\x00\x18ftypmp42"
CAMERA = CameraOut(id="CT7-1", name="I-110 : (196) Avenue 26 Off Ramp", location="I-110 · South")


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def token(client, email="user@exemple.ma", password=None):
    import os

    r = client.post("/auth/token", data={"username": email, "password": password or os.environ["DEMO_PASSWORD"]})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _fake_record_clip(camera_id: str, duration_seconds: int, dest: str) -> str:
    Path(dest).write_bytes(FAUX_MP4 + b"x" * 20_000)
    return dest


def _fake_count_video(path, line, confidence, annotated_path=None, on_progress=None):
    return {
        "total": 2,
        "by_class": {"car": 1, "motorcycle": 0, "bus": 0, "truck": 1},
        "by_direction": {"in": 1, "out": 1},
    }


def test_record_202_lance_le_meme_pipeline_que_count_video(client, monkeypatch):
    monkeypatch.setattr(routes, "list_cameras", lambda: [CAMERA])
    monkeypatch.setattr(routes, "record_clip", _fake_record_clip)
    monkeypatch.setattr(routes, "video_size", lambda path: (1280, 720))
    monkeypatch.setitem(sys.modules, "comptage.inference", types.SimpleNamespace(count_video=_fake_count_video))

    r = client.post("/v1/cameras/CT7-1/record", headers=token(client), json={"duration_seconds": 20})
    assert r.status_code == 202, r.text
    job_id = r.json()["job_id"]

    job = client.get(f"/v1/jobs/{job_id}", headers=token(client)).json()
    assert job["status"] == "done", job
    assert job["result"]["total"] == 2


def test_record_401_sans_jeton(client):
    assert client.post("/v1/cameras/CT7-1/record", json={"duration_seconds": 20}).status_code == 401


def test_record_404_camera_inconnue(client, monkeypatch):
    monkeypatch.setattr(routes, "list_cameras", lambda: [CAMERA])
    r = client.post("/v1/cameras/inconnue/record", headers=token(client), json={"duration_seconds": 20})
    assert r.status_code == 404


def test_record_422_duree_hors_bornes(client, monkeypatch):
    monkeypatch.setattr(routes, "list_cameras", lambda: [CAMERA])
    r = client.post("/v1/cameras/CT7-1/record", headers=token(client), json={"duration_seconds": 5})
    assert r.status_code == 422


def test_record_503_flux_mort(client, monkeypatch):
    def record_clip_mort(camera_id, duration_seconds, dest):
        raise IntegrationUnavailable("Le flux de cette caméra ne répond pas : en essayer une autre")

    monkeypatch.setattr(routes, "list_cameras", lambda: [CAMERA])
    monkeypatch.setattr(routes, "record_clip", record_clip_mort)
    r = client.post("/v1/cameras/CT7-1/record", headers=token(client), json={"duration_seconds": 20})
    assert r.status_code == 503
    assert "flux" in r.json()["detail"]
