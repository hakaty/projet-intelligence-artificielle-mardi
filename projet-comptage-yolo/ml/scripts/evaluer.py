"""Compare les modèles et enregistre tout dans MLflow."""
import argparse
import json
from pathlib import Path

import mlflow
import yaml

from comptage import count_video
from comptage.evaluation import (changements_identifiant, erreur_comptage,
                                 lire_comptages, mesurer_map)
from comptage.registre import URI

a = argparse.ArgumentParser()
a.add_argument("--modeles", nargs="+", help="par défaut : ceux de params.yaml")
args = a.parse_args()
p = yaml.safe_load(Path("params.yaml").read_text(encoding="utf-8"))
verite = lire_comptages("data/comptages_manuels.csv")
data_eval = Path("data/eval/data.yaml")
mlflow.set_tracking_uri(URI)
mlflow.set_experiment("comptage-vehicules")
Path("sorties").mkdir(exist_ok=True)
bilan = {}

for modele in args.modeles or p["modeles"]:
    nom = Path(modele).stem
    with mlflow.start_run(run_name=nom):
        mlflow.log_params({"modele": modele, "seuil": p["seuil"], "imgsz": p["imgsz"],
                           "saut": p["saut"], "tracker": "bytetrack"})
        mlflow.log_artifact(p["tracker"])
        m = {}
        if data_eval.exists():
            m |= mesurer_map(modele, data_eval, p["imgsz"])
        else:
            print("data/eval absent : mAP non mesurée (lancer scripts.preparer_donnees)")
        erreurs, detaillees, images, duree, switches = [], [], 0, 0.0, []
        for video, comptes in verite.items():
            chemin = Path("data/videos") / video
            # Mesure sans vidéo annotée : la vitesse est celle de l'analyse seule.
            r = count_video(chemin, p["lignes"][video], modele, p["seuil"],
                            imgsz=p["imgsz"], saut=p["saut"], tracker=p["tracker"])
            e = erreur_comptage(r.detail, comptes)
            erreurs.append(e["erreur_totale_pct"])
            detaillees.append(e["erreur_detaillee_pct"])
            images += r.images_traitees
            duree += r.duree_traitement_s
            mlflow.log_dict(r.to_dict() | e, f"comptages/{Path(video).stem}.json")
            mot = Path("data/mot") / f"{Path(video).stem}.txt"
            if mot.exists():
                switches.append(changements_identifiant(
                    chemin, mot, modele, seuil=p["seuil"], imgsz=p["imgsz"],
                    saut=p["saut"], tracker=p["tracker"]))
        m |= {"erreur_comptage_moy_pct": sum(erreurs) / len(erreurs),
              "erreur_comptage_max_pct": max(erreurs),
              "erreur_detaillee_moy_pct": sum(detaillees) / len(detaillees),
              "images_par_seconde": images / duree}
        if switches:
            m["changements_identifiant"] = sum(switches)
        mlflow.log_metrics(m)
        bilan[nom] = {k: round(v, 4) for k, v in m.items()}

Path("sorties/metrics.json").write_text(json.dumps(bilan, indent=2), encoding="utf-8")
print(json.dumps(bilan, indent=2))
