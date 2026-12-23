"""Test complet avec YOLO26n sur la vidéo de démonstration."""
from comptage import count_video
from scripts.video_demo import fabriquer


def test_un_bus(tmp_path):
    video = fabriquer(tmp_path / "demo.mp4")
    avancement = []
    r = count_video(video, (.5, 0, .5, 1), sortie=tmp_path / "s" / "annotee.mp4",
                    progression=avancement.append)
    assert r.total == 1
    assert r.par_classe["bus"] == 1
    assert avancement[-1] == 1
    assert (tmp_path / "s" / "annotee.mp4").stat().st_size > 1000
