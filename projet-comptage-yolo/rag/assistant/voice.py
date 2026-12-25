"""Question à la voix -> texte, avec faster-whisper en local (BE13, UC18)."""
import threading
from functools import lru_cache
from pathlib import Path

from .erreurs import indisponible

DUREE_MAX = 30
_verrou = threading.Lock()
# Aide Whisper à reconnaître le vocabulaire du code de la route.
VOCABULAIRE = "Question sur le Code de la route au Maroc : agglomération, poids lourd, cyclomoteur, amende, permis."


@lru_cache(maxsize=1)
def _modele():
    from faster_whisper import WhisperModel

    return WhisperModel("small", device="cpu", compute_type="int8")


def transcribe(path: str) -> dict:
    """{"text": "Les camions peuvent-ils…", "language": "fr"}. Le fichier audio est toujours supprimé.

    Lève ValueError si l'audio est illisible ou dure plus de 30 s.
    """
    try:
        try:
            from faster_whisper.audio import decode_audio

            audio = decode_audio(path)  # 16 000 valeurs par seconde
        except ImportError as e:
            raise indisponible("faster-whisper non installé (rag/requirements.txt)") from e
        except Exception as e:  # PyAV a de nombreuses classes d'erreur selon le format
            raise ValueError("Fichier audio illisible") from e
        if len(audio) > (DUREE_MAX + 1) * 16_000:
            raise ValueError(f"Audio trop long : {DUREE_MAX} secondes au plus")
        with _verrou:
            segments, _ = _modele().transcribe(audio, language="fr", vad_filter=True, initial_prompt=VOCABULAIRE)
            texte = " ".join(s.text.strip() for s in segments)
        return {"text": texte.strip(), "language": "fr"}
    finally:
        Path(path).unlink(missing_ok=True)
