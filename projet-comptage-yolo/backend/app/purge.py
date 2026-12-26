"""Purge des médias et résultats plus vieux que 24 heures.

Appelée au démarrage de l'API et après chaque téléversement vidéo : les fichiers
sont supprimés du disque, puis leurs lignes SQLAlchemy sont effacées.
"""
from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import delete, select

from app.db import CountingJob, CountResult, MediaFile, SessionLocal

RETENTION_HOURS = 24


def purge_expired(retention_hours: int = RETENTION_HOURS) -> int:
    """Supprime les jobs expirés et renvoie leur nombre."""
    cutoff = datetime.now(UTC).replace(tzinfo=None) - timedelta(
        hours=retention_hours
    )
    deleted = 0
    with SessionLocal() as db:
        jobs = db.scalars(
            select(CountingJob).where(CountingJob.created_at < cutoff)
        ).all()
        for job in jobs:
            result = db.scalar(select(CountResult).where(CountResult.job_id == job.id))
            if result is not None and result.annotated_path:
                Path(result.annotated_path).unlink(missing_ok=True)
            if job.media_id is not None:
                media = db.get(MediaFile, job.media_id)
                if media is not None:
                    Path(media.path).unlink(missing_ok=True)
                    db.delete(media)
            db.execute(delete(CountResult).where(CountResult.job_id == job.id))
            db.delete(job)
            deleted += 1
        db.commit()
    return deleted
