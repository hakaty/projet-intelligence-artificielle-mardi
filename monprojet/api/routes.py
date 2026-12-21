"""Routes métier de la v1 : détection, jobs vidéo, historique et contrats RAG.

Toutes ces routes exigent un jeton JWT valide (sauf /health et /auth/token).
"""
from __future__ import annotations

import json
import uuid
from pathlib import Path

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from monprojet.api.schemas import (
    CameraCaptureIn,
    CameraOut,
    CountOut,
    DetectionOut,
    JobListOut,
    JobOut,
    JobStatus,
    RagAskIn,
    RagAskOut,
    Role,
    UserOut,
)
from monprojet.api.ratelimit import rate_limit
from monprojet.api.security import current_user, require_admin
from monprojet.db import (
    DB_PATH,
    CountResult,
    CountingJob,
    MediaFile,
    SessionLocal,
    get_db,
)
from monprojet.integrations import (
    IntegrationUnavailable,
    capture_camera,
    count_image,
    count_video,
    list_cameras,
    rag_ask,
)
from monprojet.purge import purge_expired

router = APIRouter(
    prefix="/v1", tags=["v1"], dependencies=[Depends(rate_limit)]
)
MEDIA_DIR = DB_PATH.parent / "media"


def _save_upload(upload: UploadFile, job_id: str) -> str:
    """Écrit le fichier reçu sur le volume local dans data/media/."""
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    suffix = Path(upload.filename or "").suffix or ".bin"
    path = MEDIA_DIR / f"{job_id}{suffix}"
    path.write_bytes(upload.file.read())
    return str(path)


def _parse_line(raw: str) -> list[int]:
    """La ligne de comptage est un JSON : [x1, y1, x2, y2]."""
    try:
        values = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=422, detail="line doit être du JSON") from exc
    if (
        not isinstance(values, list)
        or len(values) != 4
        or not all(isinstance(v, (int, float)) for v in values)
    ):
        raise HTTPException(status_code=422, detail="line = [x1, y1, x2, y2] attendu")
    return [int(v) for v in values]


def _check_confidence(confidence: float) -> None:
    if not 0 <= confidence <= 1:
        raise HTTPException(status_code=422, detail="confidence doit être entre 0 et 1")


def _job_out(db: Session, job: CountingJob) -> JobOut:
    """Convertit la ligne SQLAlchemy en contrat JobOut (résultat inclus si présent)."""
    result = db.scalar(select(CountResult).where(CountResult.job_id == job.id))
    return JobOut(
        job_id=job.id,
        status=JobStatus(job.status),
        progress=job.progress,
        result=(
            CountOut(
                total=result.total,
                by_class=json.loads(result.by_class),
                by_direction=json.loads(result.by_direction),
            )
            if result is not None
            else None
        ),
        error=job.error,
    )


def run_job(job_id: str, path: str, line: list[int], confidence: float) -> None:
    """Tâche de fond : met à jour le job puis appelle le comptage du Membre 1."""
    with SessionLocal() as db:
        job = db.get(CountingJob, job_id)
        if job is None:
            return
        job.status = JobStatus.running.value
        job.progress = 0.05
        db.commit()
        try:
            counted = count_video(path, line, confidence)
            db.add(
                CountResult(
                    job_id=job_id,
                    total=counted.total,
                    by_class=json.dumps(counted.by_class),
                    by_direction=json.dumps(counted.by_direction),
                )
            )
            job.status = JobStatus.done.value
            job.progress = 1.0
        except Exception as exc:  # erreur métier ou module non livré
            job.status = JobStatus.failed.value
            job.error = str(exc)[:500]
        db.commit()


def _list_jobs(db: Session, user: UserOut) -> JobListOut:
    stmt = select(CountingJob)
    if user.role != Role.admin:
        stmt = stmt.where(CountingJob.owner_id == user.id)
    jobs = db.scalars(stmt.order_by(CountingJob.created_at.desc()))
    return JobListOut(jobs=[_job_out(db, job) for job in jobs])


@router.post("/detect/image", response_model=DetectionOut)
def detect_image(
    file: UploadFile = File(...),
    confidence: float = Form(0.5),
    user: UserOut = Depends(current_user),
) -> DetectionOut:
    """Détecte les véhicules sur une image (réponse synchrone)."""
    _check_confidence(confidence)
    path = _save_upload(file, f"image-{uuid.uuid4()}")
    try:
        return count_image(path, confidence)
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/count/video", response_model=JobOut, status_code=202)
def count_video_route(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    line: str = Form(...),
    confidence: float = Form(0.5),
    db: Session = Depends(get_db),
    user: UserOut = Depends(current_user),
) -> JobOut:
    """Lance un comptage vidéo : 202 immédiat avec job_id, traitement en fond."""
    _check_confidence(confidence)
    parsed_line = _parse_line(line)
    job_id = str(uuid.uuid4())
    job = CountingJob(
        id=job_id,
        owner_id=user.id,
        status=JobStatus.pending.value,
        model_version="yolo-preentraine",
    )
    db.add(job)
    db.flush()
    media = MediaFile(
        owner_id=user.id, path=_save_upload(file, job_id), kind="video"
    )
    db.add(media)
    db.flush()
    job.media_id = media.id
    db.commit()
    background_tasks.add_task(run_job, job_id, media.path, parsed_line, confidence)
    background_tasks.add_task(purge_expired)
    return _job_out(db, job)


@router.get("/jobs", response_model=JobListOut)
def list_jobs(
    db: Session = Depends(get_db), user: UserOut = Depends(current_user)
) -> JobListOut:
    """Historique des jobs de l'utilisateur (tous les jobs pour un admin)."""
    return _list_jobs(db, user)


@router.get("/history", response_model=JobListOut)
def history(
    db: Session = Depends(get_db), user: UserOut = Depends(current_user)
) -> JobListOut:
    """Alias de /v1/jobs, nom utilisé dans le cahier des charges."""
    return _list_jobs(db, user)


@router.get("/jobs/{job_id}", response_model=JobOut)
def get_job(
    job_id: str,
    db: Session = Depends(get_db),
    user: UserOut = Depends(current_user),
) -> JobOut:
    """État d'un job : pending, running, done ou failed."""
    job = db.get(CountingJob, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job introuvable")
    if job.owner_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="Job appartient à un autre compte")
    return _job_out(db, job)


@router.post("/rag/ask", response_model=RagAskOut)
def rag_ask_route(
    payload: RagAskIn, user: UserOut = Depends(current_user)
) -> RagAskOut:
    """Contrat Membre 4 : question + sources (503 tant que le module n'existe pas)."""
    try:
        return rag_ask(payload.question, payload.top_k)
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/cameras", response_model=list[CameraOut])
def cameras(user: UserOut = Depends(current_user)) -> list[CameraOut]:
    """Contrat Membre 4 : liste des caméras 511NY."""
    try:
        return list_cameras()
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/cameras/{camera_id}/capture", response_model=DetectionOut)
def camera_capture(
    camera_id: str,
    payload: CameraCaptureIn | None = None,
    user: UserOut = Depends(current_user),
) -> DetectionOut:
    """Contrat Membre 4 : capture courte et détection sur une caméra."""
    duration = payload.duration_seconds if payload is not None else 30
    try:
        return capture_camera(camera_id, duration)
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/admin/purge")
def purge_now(admin: UserOut = Depends(require_admin)) -> dict[str, int]:
    """Purge manuelle des médias de plus de 24 h (admin uniquement)."""
    return {"deleted": purge_expired()}
