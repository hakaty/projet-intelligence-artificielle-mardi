"""Caméras 511NY (Membre 4 · El Mehdi). Cahier des charges : section 2.4, UC17.

La clé ne vient QUE de la variable d'environnement NY511_API_KEY : jamais dans Git.
Formats : CameraOut et DetectionOut dans backend/app/api/schemas.py.
"""
import logging
import os
import subprocess
import tempfile
import threading
import time
from collections import deque
from pathlib import Path

import httpx

from .erreurs import indisponible

journal = logging.getLogger(__name__)

URL = "https://511ny.org/api/getcameras"
DUREE_CACHE = 3600
APPELS_PAR_MINUTE = 10
CONFIANCE = 0.25  # seuil retenu par Hajar (ml/params.yaml)
NB_IMAGES = 5  # images analysées par extrait

_verrou = threading.Lock()
_cache: dict = {"heure": 0.0, "cameras": []}
_appels: deque[float] = deque(maxlen=APPELS_PAR_MINUTE)


def _telecharger() -> list[dict]:
    cle = os.environ.get("NY511_API_KEY", "").strip()
    if not cle:
        raise indisponible("Clé 511NY absente : définir NY511_API_KEY")
    maintenant = time.monotonic()
    if len(_appels) == APPELS_PAR_MINUTE and maintenant - _appels[0] < 60:
        raise indisponible("Limite d'appels 511NY atteinte : réessayer dans une minute")
    _appels.append(maintenant)
    # « from None » partout : l'adresse, donc la clé, ne doit apparaître dans aucun journal.
    try:
        r = httpx.get(URL, params={"key": cle, "format": "json"}, timeout=60)
    except httpx.HTTPError as e:
        raise indisponible(f"511NY ne répond pas ({type(e).__name__})") from None
    if r.status_code != 200:
        raise indisponible(f"511NY a refusé la demande (code {r.status_code})")
    try:
        donnees = r.json()
    except ValueError:
        donnees = None
    if not isinstance(donnees, list):
        raise indisponible("Réponse inattendue de 511NY : clé invalide, trop d'appels ou API modifiée (voir rag/README.md)")
    cameras = [{k.lower(): v for k, v in c.items()} for c in donnees]
    return [c for c in cameras
            if str(c.get("videourl") or "").startswith("https://") and not c.get("disabled") and not c.get("blocked")]


def _cameras() -> list[dict]:
    """Liste gardée une heure. Si 511NY tombe en panne ensuite, l'ancienne liste sert encore."""
    with _verrou:
        if not _cache["cameras"] or time.monotonic() - _cache["heure"] > DUREE_CACHE:
            try:
                _cache.update(cameras=_telecharger(), heure=time.monotonic())
            except Exception:
                if not _cache["cameras"]:
                    raise
        return _cache["cameras"]


def list_cameras() -> list[dict]:
    """[{"id": "R11_002", "name": "I-495 @ 48th St", "location": "I-495 · Eastbound"}]"""
    return [
        {"id": str(c["id"]), "name": c.get("name") or str(c["id"]),
         "location": " · ".join(str(c[k]) for k in ("roadwayname", "directionoftravel")
                                if c.get(k) and c[k] != "Unknown") or None}
        for c in _cameras()
    ]


def _images(url: str, duree: int, dossier: Path) -> list[Path]:
    """Lit le flux pendant « duree » secondes et garde NB_IMAGES images réparties dans l'extrait."""
    import imageio_ffmpeg

    commande = [
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-protocol_whitelist", "https,http,tls,tcp,crypto,hls", "-i", url,
        "-t", str(duree), "-an", "-vf", f"fps={NB_IMAGES}/{duree}", str(dossier / "%02d.jpg"),
    ]
    try:
        fin = subprocess.run(commande, capture_output=True, text=True, errors="replace",
                             timeout=duree * 2 + 30, check=False)
        if fin.returncode:
            journal.warning("ffmpeg : %s", fin.stderr.strip()[-300:])
    except subprocess.TimeoutExpired:
        pass  # flux lent : les images déjà écrites suffisent
    return sorted(dossier.glob("*.jpg"))


def capture_camera(camera_id: str, duration_seconds: int) -> dict:
    """Capture 10 à 60 s du flux et renvoie la détection de l'image la plus chargée.

    Les boîtes et les comptes viennent de la même image : ils sont donc cohérents. L'extrait est
    supprimé à la fin.
    """
    if not 10 <= duration_seconds <= 60:
        raise ValueError("La durée doit être entre 10 et 60 secondes")
    camera = next((c for c in _cameras() if str(c["id"]) == camera_id), None)
    if camera is None:
        raise indisponible("Caméra inconnue ou hors service")
    try:
        from comptage.inference import count_image
    except ImportError as e:
        raise indisponible("Modèle de comptage non installé (ml/requirements.txt)") from e
    with tempfile.TemporaryDirectory() as dossier:
        try:
            images = _images(camera["videourl"], duration_seconds, Path(dossier))
        except ImportError as e:
            raise indisponible("imageio-ffmpeg non installé (rag/requirements.txt)") from e
        if not images:
            raise indisponible("Le flux de cette caméra ne répond pas : en essayer une autre")
        return max((count_image(str(i), CONFIANCE) for i in images), key=lambda r: len(r["boxes"]))
