"""Tire un petit jeu d'évaluation d'UA-DETRAC et convertit ses classes vers COCO."""
import random
import shutil
import sys
from pathlib import Path

import yaml
from ultralytics.utils import YAML, ROOT

# Le data.yaml publié annonce 0 car, 1 bus, 2 truck, 3 van, mais les annotations ne
# suivent pas cet ordre. Vérifié avec scripts.verifier_classes : 0 = autres (surtout des
# camions), 1 = voiture, 2 = van, 3 = bus.
# COCO n'a pas « van » : il est compté comme voiture (à expliquer dans le rapport).
VERS_COCO = {0: 7, 1: 2, 2: 2, 3: 5}
SOURCE, CIBLE = Path("data/ua_detrac"), Path("data/eval")


def convertir(texte: str) -> str:
    lignes = []
    for l in texte.splitlines():
        if l.strip():
            classe, reste = l.split(maxsplit=1)
            lignes.append(f"{VERS_COCO[int(classe)]} {reste}")
    return "\n".join(lignes)


def preparer(source=SOURCE, cible=CIBLE, nombre=200, graine=42) -> int:
    noms = yaml.safe_load((source / "data.yaml").read_text(encoding="utf-8"))["names"]
    noms = list(noms.values()) if isinstance(noms, dict) else noms
    if [n.lower() for n in noms] != ["car", "bus", "truck", "van"]:
        sys.exit(f"Le jeu de données a changé : {noms}. Relancer scripts.verifier_classes.")
    images = sorted(i for i in (source / "test").rglob("*")
                    if i.suffix.lower() in {".jpg", ".jpeg", ".png"})
    if not images:
        sys.exit(f"Aucune image dans {source / 'test'}")
    shutil.rmtree(cible, ignore_errors=True)
    (cible / "images").mkdir(parents=True)
    (cible / "labels").mkdir()
    choix = random.Random(graine).sample(images, min(nombre, len(images)))
    for image in choix:
        label = image.parent.parent / "labels" / f"{image.stem}.txt"
        if not label.exists():
            sys.exit(f"Annotation absente : {label}")
        shutil.copy(image, cible / "images" / image.name)
        (cible / "labels" / label.name).write_text(convertir(label.read_text()))
    coco = YAML.load(ROOT / "cfg" / "datasets" / "coco.yaml")["names"]
    (cible / "data.yaml").write_text(yaml.safe_dump(
        {"path": str(cible.resolve()), "train": "images", "val": "images", "names": coco}))
    return len(choix)


if __name__ == "__main__":
    p = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))
    print(preparer(nombre=p["nb_images_eval"], graine=p["graine"]), "images prêtes dans", CIBLE)
