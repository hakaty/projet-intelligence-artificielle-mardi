"""Chaque test démarre avec une base SQLite vide, dans un dossier temporaire."""
import os
import tempfile

os.environ.setdefault("DATABASE_URL", f"sqlite:///{tempfile.mkdtemp()}/test.db")
os.environ.setdefault("JWT_SECRET", "secret-de-test")
os.environ.setdefault("DEMO_PASSWORD", "mot-de-passe-de-test")
os.environ.setdefault("ASSISTANT_PRECHAUFFAGE", "0")  # aucun téléchargement de modèle en test/CI
