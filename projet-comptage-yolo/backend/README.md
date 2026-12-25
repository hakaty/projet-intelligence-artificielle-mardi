# backend/ — API FastAPI · Membre 2 : Malak Azalim

Fonctionnalités du cahier des charges : BE1, BE5 à BE9 · endpoints de la section 3.2.

```bash
cd projet-comptage-yolo/backend
python -m venv .venv && source .venv/bin/activate   # Windows : .venv\Scripts\Activate.ps1
pip install -r requirements.txt
# PYTHONPATH : l'API trouve aussi le code de ml/ et rag/
export PYTHONPATH=.:../ml:../rag                      # Windows : $env:PYTHONPATH=".;..\ml;..\rag"
python -m pytest tests
python -m uvicorn app.api.main:app --reload           # http://localhost:8000/docs
```

Comptes de démonstration créés au démarrage (`user@exemple.ma` et `admin@exemple.ma`)
uniquement si `DEMO_PASSWORD` est défini dans `.env`.

## Brancher le travail des autres membres

`app/integrations.py` appelle les modules des autres membres. Tant qu'un module n'existe pas,
la route répond **503** avec un message clair :

| Fonction | Module attendu | Membre |
|---|---|---|
| `count_image`, `count_video` | `ml/comptage/inference.py` | Membre 1 · Hajar |
| `rag_ask` | `rag/assistant/service.py` | Membre 4 · El Mehdi |
| `list_cameras`, `capture_camera` | `rag/assistant/cameras.py` | Membre 4 · El Mehdi |
