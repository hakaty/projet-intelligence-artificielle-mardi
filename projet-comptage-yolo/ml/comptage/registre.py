"""Registre MLflow : enregistrer, promouvoir et charger le modèle."""
import os
from pathlib import Path

import mlflow

NOM = "comptage-vehicules"
ALIAS = "production"
RACINE = Path(__file__).resolve().parent.parent
URI = os.environ.get("MLFLOW_TRACKING_URI", f"sqlite:///{(RACINE / 'mlflow.db').as_posix()}")


def trouver_openvino(dossier) -> str:
    # Ultralytics reconnaît un modèle OpenVINO au nom de son dossier.
    return str(next(Path(dossier).rglob("*_openvino_model")))


class ModeleExporte(mlflow.pyfunc.PythonModel):
    """Enveloppe minimale : elle transporte le dossier OpenVINO dans le registre."""

    def load_context(self, context):
        self.dossier = trouver_openvino(context.artifacts["openvino"])

    def predict(self, context, model_input, params=None):
        from ultralytics import YOLO
        return [r.to_json() for r in YOLO(self.dossier, task="detect")(list(model_input), verbose=False)]


def charger_production(repli="yolo26n.pt") -> tuple[str, str]:
    """Renvoie (chemin du modèle, version). Si MLflow est indisponible : poids locaux."""
    try:
        mlflow.set_tracking_uri(URI)
        version = mlflow.MlflowClient().get_model_version_by_alias(NOM, ALIAS).version
        dossier = mlflow.artifacts.download_artifacts(f"models:/{NOM}@{ALIAS}")
    except mlflow.exceptions.MlflowException as e:
        print(f"Modèle de production introuvable dans MLflow, poids locaux {repli} : {e}")
        return repli, "local"
    return trouver_openvino(dossier), str(version)
