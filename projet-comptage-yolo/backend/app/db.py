"""Persistance SQLite : utilisateurs, médias, jobs et résultats de comptage.

Une seule base, un seul fichier, zéro configuration. L'ORM permettra de passer à
PostgreSQL en changeant uniquement DATABASE_URL.
"""
from __future__ import annotations

import os
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    create_engine,
    inspect,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from app.api.schemas import JobStatus, Role

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "app.db"
DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{DB_PATH}")

_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=_connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def _utcnow() -> datetime:
    """UTC naïf : compatible avec DateTime SQLite et sans avertissement Python."""
    return datetime.now(UTC).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class User(Base):
    """Compte utilisateur ou administrateur (mot de passe jamais en clair)."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20), default=Role.user.value)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class MediaFile(Base):
    """Image ou vidéo téléversée, stockée sur le volume local."""

    __tablename__ = "media_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    path: Mapped[str] = mapped_column(String(500))
    kind: Mapped[str] = mapped_column(String(10))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class CountingJob(Base):
    """Traitement vidéo asynchrone : pending -> running -> done / failed."""

    __tablename__ = "counting_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    media_id: Mapped[int | None] = mapped_column(ForeignKey("media_files.id"), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default=JobStatus.pending.value, index=True
    )
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    model_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    error: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, onupdate=datetime.utcnow
    )


class CountResult(Base):
    """Résultat chiffré d'un job ; les dictionnaires sont stockés en JSON texte."""

    __tablename__ = "count_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    job_id: Mapped[str] = mapped_column(ForeignKey("counting_jobs.id"), unique=True)
    total: Mapped[int] = mapped_column(Integer, default=0)
    by_class: Mapped[str] = mapped_column(String(1000), default="{}")
    by_direction: Mapped[str] = mapped_column(String(1000), default="{}")
    extras: Mapped[str | None] = mapped_column(String(8000), nullable=True)
    annotated_path: Mapped[str | None] = mapped_column(String(500), nullable=True)


def init_db() -> None:
    """Crée le dossier et les tables si besoin (appelé au démarrage de l'API).

    Met aussi à jour une base créée par une version précédente de l'API :
    create_all() crée les tables manquantes mais n'ajoute jamais de colonne.
    """
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    _migrer()


def _migrer() -> None:
    """Ajoute les colonnes récentes et retire `users.disabled` (remplacée par `active`)."""
    users = {c["name"] for c in inspect(engine).get_columns("users")}
    resultats = {c["name"] for c in inspect(engine).get_columns("count_results")}
    with engine.begin() as conn:
        if "active" not in users:
            conn.execute(text("ALTER TABLE users ADD COLUMN active BOOLEAN NOT NULL DEFAULT 1"))
        if "disabled" in users:
            conn.execute(text("UPDATE users SET active = 0 WHERE disabled = 1"))
            conn.execute(text("ALTER TABLE users DROP COLUMN disabled"))
        if "extras" not in resultats:
            conn.execute(text("ALTER TABLE count_results ADD COLUMN extras VARCHAR(8000)"))
        if "annotated_path" not in resultats:
            conn.execute(text("ALTER TABLE count_results ADD COLUMN annotated_path VARCHAR(500)"))


def get_db():
    """Dépendance FastAPI : une session par requête, toujours fermée."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
