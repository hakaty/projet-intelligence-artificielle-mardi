"""Le contrat avec l'API (formats de backend/app/api/schemas.py)."""
import pytest
from ultralytics.utils import ASSETS

from comptage import inference
from scripts.video_demo import fabriquer

CLASSES = {"car", "motorcycle", "bus", "truck"}


def test_count_image():
    r = inference.count_image(str(ASSETS / "bus.jpg"), 0.25)
    assert r["counts"]["bus"] == 1
    assert set(r["counts"]) == CLASSES
    assert set(r["boxes"][0]) == {"label", "confidence", "x1", "y1", "x2", "y2", "track_id"}


def test_count_video_en_pixels(tmp_path):
    video = fabriquer(tmp_path / "demo.mp4")  # 1280 x 720, un bus vers la droite
    r = inference.count_video(str(video), [640, 0, 640, 720], 0.25)
    assert r["total"] == 1
    assert r["by_class"] == {"car": 0, "motorcycle": 0, "bus": 1, "truck": 0}
    assert r["by_direction"] == {"in": 0, "out": 1}


def test_confidence_invalide():
    with pytest.raises(ValueError):
        inference.count_image("x.jpg", 1.5)
