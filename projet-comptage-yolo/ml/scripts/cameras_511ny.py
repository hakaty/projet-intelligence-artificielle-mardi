"""Enregistre de courts extraits des caméras 511NY dans data/videos.

Clé : variable d'environnement NY511_API_KEY (jamais dans un fichier du projet).

  python -m scripts.cameras_511ny liste I-87
  python -m scripts.cameras_511ny capture ID_CAMERA route1 --secondes 45
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import imageio_ffmpeg
import requests

URL = os.environ.get("NY511_URL", "https://511ny.org/api/getcameras")
CACHE = Path("sorties/cameras_511ny.json")


def cameras() -> list[dict]:
    # Liste gardée une heure : l'API limite le nombre d'appels.
    if CACHE.exists() and time.time() - CACHE.stat().st_mtime < 3600:
        return json.loads(CACHE.read_text(encoding="utf-8"))
    cle = os.environ.get("NY511_API_KEY", "").strip()
    if not cle:
        sys.exit('Clé absente. Dans PowerShell : $env:NY511_API_KEY = "votre_cle"')
    # Les messages d'erreur n'affichent pas l'adresse, car elle contient la clé.
    try:
        r = requests.get(URL, params={"key": cle, "format": "json"}, timeout=60)
    except requests.RequestException as e:
        sys.exit(f"511NY ne répond pas ({type(e).__name__}).")
    if r.status_code != 200:
        sys.exit(f"511NY a refusé la demande (code {r.status_code}). Vérifier la clé.")
    try:
        donnees = r.json()
    except ValueError:
        donnees = None
    if not isinstance(donnees, list):
        sys.exit("Réponse inattendue de 511NY : clé invalide ou trop d'appels. Attendre une minute.")
    liste = [{k.lower(): v for k, v in c.items()} for c in donnees]
    liste = [c for c in liste if c.get("videourl") and not c.get("disabled") and not c.get("blocked")]
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(liste), encoding="utf-8")
    return liste


def capturer(url: str, sortie: Path, secondes: int) -> None:
    sortie.parent.mkdir(parents=True, exist_ok=True)
    try:
        p = subprocess.run(
            [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", url,
             "-t", str(secondes), "-an", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p",
             str(sortie)], capture_output=True, text=True, errors="replace", timeout=secondes * 3 + 60)
        erreur = p.stderr.strip()[-300:] if p.returncode else ""
    except subprocess.TimeoutExpired:
        erreur = "le flux est trop lent"
    if erreur or not sortie.exists() or sortie.stat().st_size < 10_000:
        sortie.unlink(missing_ok=True)
        sys.exit(f"Capture impossible, essayer une autre caméra. {erreur}")


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    s = a.add_subparsers(dest="action", required=True)
    l = s.add_parser("liste")
    l.add_argument("mot", nargs="?", default="", help="route ou lieu, ex. I-87")
    c = s.add_parser("capture")
    c.add_argument("id")
    c.add_argument("nom", help="nom de la vidéo, ex. route1")
    c.add_argument("--secondes", type=int, default=45)
    args = a.parse_args()
    toutes = cameras()
    if args.action == "liste":
        trouvees = [c for c in toutes if args.mot.lower() in f"{c.get('name')} {c.get('roadwayname')}".lower()]
        for c in trouvees[:30]:
            print(f"{c['id']}  |  {c.get('name')}")
        print(f"\n{len(trouvees)} caméras avec vidéo (30 affichées au plus)")
    else:
        if not 5 <= args.secondes <= 120:
            a.error("--secondes doit être entre 5 et 120")
        camera = next((c for c in toutes if str(c["id"]) == args.id), None)
        if camera is None:
            sys.exit("Identifiant inconnu : le copier depuis la commande liste.")
        sortie = Path("data/videos") / f"{Path(args.nom).stem}.mp4"
        print("Enregistrement en cours :", camera.get("name"))
        capturer(camera["videourl"], sortie, args.secondes)
        print("Vidéo prête :", sortie)
