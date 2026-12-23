"""Exporte un modèle en OpenVINO, l'enregistre dans MLflow et le met en production."""
import argparse
import shutil
import tempfile
from pathlib import Path

import mlflow
from ultralytics import YOLO

from comptage.registre import ALIAS, NOM, URI, ModeleExporte

a = argparse.ArgumentParser()
a.add_argument("modele", help="ex. yolo26n.pt")
args = a.parse_args()
dossier = Path(YOLO(args.modele).export(format="openvino", imgsz=640))
# MLflow aplatit le dossier envoyé : un dossier parent garde le nom *_openvino_model.
parent = Path(tempfile.mkdtemp())
shutil.copytree(dossier, parent / dossier.name)
mlflow.set_tracking_uri(URI)
mlflow.set_experiment("comptage-vehicules")
with mlflow.start_run(run_name=f"promotion-{args.modele}"):
    mlflow.log_param("modele", args.modele)
    info = mlflow.pyfunc.log_model(
        name="modele", python_model=ModeleExporte(), artifacts={"openvino": str(parent)},
        registered_model_name=NOM, pip_requirements=["ultralytics", "openvino"])
version = info.registered_model_version
client = mlflow.MlflowClient()
client.set_registered_model_alias(NOM, ALIAS, version)
client.set_model_version_tag(NOM, version, "base", args.modele)
print(f"{NOM} version {version} -> {ALIAS}")
