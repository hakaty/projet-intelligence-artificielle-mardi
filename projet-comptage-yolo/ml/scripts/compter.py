"""Compte les véhicules d'une vidéo avec les réglages de params.yaml."""
import argparse
import json
from pathlib import Path

import yaml

from comptage import count_video

a = argparse.ArgumentParser()
a.add_argument("video", type=Path)
a.add_argument("--modele", default="yolo26n.pt")
args = a.parse_args()
p = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))
if args.video.name not in p["lignes"]:
    a.error(f"Ajouter la ligne de {args.video.name} dans params.yaml (voir scripts.grille)")
r = count_video(args.video, p["lignes"][args.video.name], args.modele, p["seuil"],
                sortie=Path("sorties") / f"{args.video.stem}_annotee.mp4",
                imgsz=p["imgsz"], saut=p["saut"], tracker=p["tracker"],
                zone_vitesse=(p.get("zones_vitesse") or {}).get(args.video.name))
print(json.dumps(r.to_dict(), indent=2, ensure_ascii=False))
