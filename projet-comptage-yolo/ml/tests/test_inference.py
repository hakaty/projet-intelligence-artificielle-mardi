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
    assert r["by_class_direction"]["bus"] == {"in": 0, "out": 1}
    assert [(p["label"], p["direction"]) for p in r["passages"]] == [("bus", "out")]
    assert 0 < r["passages"][0]["t_s"] < r["duration_s"] == 2.4
    assert r["processing_s"] > 0
    assert "speed_kmh" not in r  # jamais de vitesse sans calibration


def test_count_video_options(tmp_path):
    video = fabriquer(tmp_path / "demo.mp4")
    annotee, avancement = tmp_path / "annotee.mp4", []
    zone = {"points": [(0, .5), (1, .5), (1, .9), (0, .9)], "largeur_m": 30, "longueur_m": 7}
    r = inference.count_video(str(video), [640, 0, 640, 720], 0.25, annotated_path=str(annotee),
                              on_progress=avancement.append, speed_zone=zone)
    assert annotee.stat().st_size > 1000
    assert avancement[-1] == 1
    # Le bus avance de 835 pixels en 59 images : environ 30 km/h avec cette calibration.
    assert r["speed_kmh"]["bus"] == pytest.approx(30, abs=3)


def test_confidence_invalide():
    with pytest.raises(ValueError):
        inference.count_image("x.jpg", 1.5)
