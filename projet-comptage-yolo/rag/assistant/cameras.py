"""Caméras (Membre 4 · El Mehdi). Cahier des charges : section 2.4, UC17.

Deux sources, selon la configuration :
- 511NY (New York) si NY511_API_KEY est définie. La clé ne vient QUE de cette variable
  d'environnement : jamais dans Git.
- Sinon, Caltrans (Californie, district CALTRANS_DISTRICT, défaut "7" = Los Angeles) :
  caméras publiques, sans clé. Bascule nécessaire car le NYSDOT a suspendu la délivrance
  de nouvelles clés 511NY.
Côté Caltrans, beaucoup de caméras listées « en service » ont en réalité un flux mort
(404) : la liste renvoyée par list_cameras() ne garde que les flux qui répondent vraiment
(voir _filtrer_flux_vivants), au plus MAX_CAMERAS_CALTRANS.

Deux façons d'utiliser un flux : capture_camera() (images + détection, réponse synchrone)
et record_clip() (extrait brut sans ré-encodage, analysé ensuite comme une vidéo classique
par /v1/cameras/{id}/record : ligne de comptage, sens, vidéo annotée).
Formats : CameraOut et DetectionOut dans backend/app/api/schemas.py.
"""
import logging
import os
import subprocess
import tempfile
import threading
import time
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

from .erreurs import indisponible

journal = logging.getLogger(__name__)

URL_511NY = "https://511ny.org/api/getcameras"
URL_CALTRANS = "https://cwwp2.dot.ca.gov/data/d{district}/cctv/cctvStatusD{district:0>2}.json"
DUREE_CACHE = 3600
APPELS_PAR_MINUTE = 10
CONFIANCE = 0.25  # seuil retenu par Hajar (ml/params.yaml)
NB_IMAGES = 5  # images analysées par extrait
MAX_CAMERAS_CALTRANS = 40
VERIF_FLUX_LOT = 16  # caméras vérifiées en parallèle (ThreadPoolExecutor)
VERIF_FLUX_TIMEOUT = 5  # secondes par vérification
TAILLE_MIN_EXTRAIT = 10 * 1024  # 10 Ko : en dessous, ce n'est pas une vraie vidéo

_verrou = threading.Lock()
_cache: dict = {"heure": 0.0, "cameras": [], "source": None}
_appels: deque[float] = deque(maxlen=APPELS_PAR_MINUTE)


def source() -> str:
    """"511NY" ou "Caltrans" selon la configuration active."""
    return "511NY" if os.environ.get("NY511_API_KEY", "").strip() else "Caltrans"


def _telecharger_511ny(cle: str) -> list[dict]:
    maintenant = time.monotonic()
    if len(_appels) == APPELS_PAR_MINUTE and maintenant - _appels[0] < 60:
        raise indisponible("Limite d'appels 511NY atteinte : réessayer dans une minute")
    _appels.append(maintenant)
    # « from None » partout : l'adresse, donc la clé, ne doit apparaître dans aucun journal.
    try:
        r = httpx.get(URL_511NY, params={"key": cle, "format": "json"}, timeout=60)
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


def _flux_vivant(url: str) -> bool:
    """Un flux « en service » côté Caltrans peut quand même renvoyer 404 (serveur éteint)."""
    try:
        r = httpx.get(url, timeout=VERIF_FLUX_TIMEOUT)
    except httpx.HTTPError:
        return False
    return r.status_code == 200


def _filtrer_flux_vivants(candidats: list[dict]) -> list[dict]:
    """Vérifie les candidats par lots en parallèle, s'arrête dès MAX_CAMERAS_CALTRANS trouvés.

    Ne compte pas dans la limite 10 appels/min de _appels : c'est la liste qui compte,
    pas chaque vérification de flux.
    """
    vivantes: list[dict] = []
    with ThreadPoolExecutor(max_workers=VERIF_FLUX_LOT) as executeur:
        for debut in range(0, len(candidats), VERIF_FLUX_LOT):
            lot = candidats[debut:debut + VERIF_FLUX_LOT]
            resultats = executeur.map(_flux_vivant, [c["videourl"] for c in lot])
            for camera, vivant in zip(lot, resultats):
                if vivant:
                    vivantes.append(camera)
                    if len(vivantes) >= MAX_CAMERAS_CALTRANS:
                        return vivantes
    return vivantes


def _telecharger_caltrans() -> list[dict]:
    maintenant = time.monotonic()
    if len(_appels) == APPELS_PAR_MINUTE and maintenant - _appels[0] < 60:
        raise indisponible("Limite d'appels Caltrans atteinte : réessayer dans une minute")
    _appels.append(maintenant)
    district = os.environ.get("CALTRANS_DISTRICT", "7").strip() or "7"
    url = URL_CALTRANS.format(district=district)
    try:
        r = httpx.get(url, timeout=60)
    except httpx.HTTPError as e:
        raise indisponible(f"Caltrans ne répond pas ({type(e).__name__})") from None
    if r.status_code != 200:
        raise indisponible(f"Caltrans a refusé la demande (code {r.status_code})")
    try:
        donnees = r.json()
    except ValueError:
        donnees = None
    bruts = donnees.get("data") if isinstance(donnees, dict) else None
    if not isinstance(bruts, list):
        raise indisponible("Réponse inattendue de Caltrans : API modifiée (voir rag/README.md)")
    candidats = []
    for item in bruts:
        c = item.get("cctv") if isinstance(item, dict) else None
        if not isinstance(c, dict):
            continue
        if c.get("inService") != "true":
            continue
        url_video = str((c.get("imageData") or {}).get("streamingVideoURL") or "")
        if not url_video.startswith("https://"):
            continue
        emplacement = c.get("location") or {}
        candidats.append({
            "id": f"CT7-{c.get('index')}",
            "name": emplacement.get("locationName") or str(c.get("index")),
            "roadwayname": emplacement.get("route"),
            "directionoftravel": emplacement.get("direction"),
            "nearbyplace": emplacement.get("nearbyPlace"),
            "videourl": url_video,
        })
    vivantes = _filtrer_flux_vivants(candidats)
    if not vivantes:
        raise indisponible("Aucune caméra Caltrans ne diffuse en ce moment")
    return vivantes


def _telecharger() -> list[dict]:
    cle = os.environ.get("NY511_API_KEY", "").strip()
    return _telecharger_511ny(cle) if cle else _telecharger_caltrans()


def _cameras() -> list[dict]:
    """Liste gardée une heure. Si la source tombe en panne ensuite, l'ancienne liste sert encore."""
    with _verrou:
        src = source()
        if not _cache["cameras"] or _cache["source"] != src or time.monotonic() - _cache["heure"] > DUREE_CACHE:
            try:
                _cache.update(cameras=_telecharger(), heure=time.monotonic(), source=src)
            except Exception:
                if not _cache["cameras"] or _cache["source"] != src:
                    raise
        return _cache["cameras"]


def list_cameras() -> list[dict]:
    """[{"id": "R11_002", "name": "I-495 @ 48th St", "location": "I-495 · Eastbound"}]"""
    return [
        {"id": str(c["id"]), "name": c.get("name") or str(c["id"]),
         "location": " · ".join(str(c[k]) for k in ("roadwayname", "directionoftravel", "nearbyplace")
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


def record_clip(camera_id: str, duration_seconds: int, dest: Path) -> Path:
    """Enregistre un extrait brut (sans ré-encodage) d'une caméra, pour un comptage vidéo classique.

    Contrairement à capture_camera (images + détection synchrone), l'extrait écrit dans « dest »
    est ensuite analysé comme une vidéo envoyée par l'utilisateur (ligne de comptage, sens,
    vidéo annotée) par l'appelant (voir POST /v1/cameras/{id}/record).
    """
    if not 10 <= duration_seconds <= 60:
        raise ValueError("La durée doit être entre 10 et 60 secondes")
    camera = next((c for c in _cameras() if str(c["id"]) == camera_id), None)
    if camera is None:
        raise indisponible("Caméra inconnue ou hors service")
    import imageio_ffmpeg

    commande = [
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-protocol_whitelist", "https,http,tls,tcp,crypto,hls", "-i", camera["videourl"],
        "-t", str(duration_seconds), "-an", "-c:v", "copy", str(dest),
    ]
    echec = False
    try:
        fin = subprocess.run(commande, capture_output=True, text=True, errors="replace",
                             timeout=duration_seconds * 2 + 30, check=False)
        if fin.returncode:
            echec = True
            journal.warning("ffmpeg : %s", fin.stderr.strip()[-300:])
    except subprocess.TimeoutExpired:
        pass  # flux lent : le fichier déjà écrit peut suffire, voir la taille ci-dessous
    if echec or not dest.is_file() or dest.stat().st_size < TAILLE_MIN_EXTRAIT:
        raise indisponible("Le flux de cette caméra ne répond pas : en essayer une autre")
    return dest
