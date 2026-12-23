# rag/ — Assistant réglementaire et caméras 511NY · Membre 4 : El Mehdi Benali

Fonctionnalités du cahier des charges : BE11, BE13, service 511NY · cas UC9, UC11, UC17, UC18.

| Fichier | Contenu |
|---|---|
| `assistant/service.py` | `ask()` : la chaîne RAG (contrat décrit dans le fichier) |
| `assistant/cameras.py` | `list_cameras()`, `capture_camera()` : API 511NY |
| `corpus/` | les textes de loi (suivis par DVC, pas par Git) |
| `eval/` | les 50 questions d'évaluation RAGAS |

```bash
cd projet-comptage-yolo/rag
pip install -r requirements.txt
export NY511_API_KEY=...        # jamais dans un fichier suivi par Git
python -m pytest tests
```
