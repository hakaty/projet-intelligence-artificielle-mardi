# ml/ — Modèle, suivi et MLOps · Membre 1 : Hajar El Alaoui

Fonctionnalités du cahier des charges : BE2, BE3, BE4, BE10, BE12, BE14 (option) · cas UC13 à UC15.

## À faire, dans l'ordre

1. Données : UA-DETRAC + vidéos de l'équipe dans `data/` (jamais dans Git), versionnées avec `dvc add`.
2. Comparer YOLO26n, YOLO11n, YOLOv8n dans MLflow : mAP50, erreur de comptage, ID switches, images/s sur CPU.
3. ByteTrack + ligne de comptage (par classe et par sens).
4. Écrire `count_image` et `count_video` dans `comptage/inference.py` (le contrat y est décrit).
5. Exporter le modèle retenu en OpenVINO, le passer « Production » dans MLflow.

```bash
cd projet-comptage-yolo/ml
pip install -r requirements.txt
python -m pytest tests
```
