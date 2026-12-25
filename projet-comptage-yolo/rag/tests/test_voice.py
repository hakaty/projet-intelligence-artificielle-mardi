import types
import wave

import pytest

pytest.importorskip("faster_whisper")
from assistant import voice


def wav(chemin, secondes):
    with wave.open(str(chemin), "wb") as f:
        f.setnchannels(1), f.setsampwidth(2), f.setframerate(16_000)
        f.writeframes(b"\0\0" * int(16_000 * secondes))
    return str(chemin)


@pytest.fixture(autouse=True)
def faux_whisper(monkeypatch):
    segments = [types.SimpleNamespace(text=" Les camions"), types.SimpleNamespace(text=" peuvent-ils entrer ?")]
    modele = types.SimpleNamespace(transcribe=lambda audio, **k: (iter(segments), None))
    monkeypatch.setattr(voice, "_modele", lambda: modele)


def test_transcription_puis_suppression(tmp_path):
    f = wav(tmp_path / "a.wav", 2)
    assert voice.transcribe(f) == {"text": "Les camions peuvent-ils entrer ?", "language": "fr"}
    assert not (tmp_path / "a.wav").exists()


def test_audio_trop_long_ou_illisible_supprime_aussi(tmp_path):
    with pytest.raises(ValueError, match="trop long"):
        voice.transcribe(wav(tmp_path / "long.wav", 40))
    (tmp_path / "faux.webm").write_bytes(b"rien")
    with pytest.raises(ValueError, match="illisible"):
        voice.transcribe(str(tmp_path / "faux.webm"))
    assert list(tmp_path.glob("*.w*")) == []
