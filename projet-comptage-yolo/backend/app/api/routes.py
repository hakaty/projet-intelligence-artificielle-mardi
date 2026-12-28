"""Routes métier de la v1 : détection, jobs vidéo, historique et contrats RAG.

Toutes ces routes exigent un jeton JWT valide (sauf /health et /auth/token).
"""
from __future__ import annotations

import json
import secrets
import tempfile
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
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.ratelimit import rate_limit
from app.api.schemas import (
    CameraCaptureIn,
    CameraOut,
    CameraRecordIn,
    CountOut,
    DetectionOut,
    JobListOut,
    JobOut,
    JobStatus,
    RagAskIn,
    RagAskOut,
    Role,
    UserCreate,
    UserOut,
    UserPatch,
)
from app.api.security import current_user, hash_password, require_admin
from app.db import (
    DB_PATH,
    CountingJob,
    CountResult,
    MediaFile,
    SessionLocal,
    User,
    get_db,
)
from app.integrations import (
    IntegrationUnavailable,
    capture_camera,
    corpus_add_document,
    corpus_delete_document,
    corpus_list_documents,
    corpus_quality,
    corpus_reindex,
    corpus_status,
    count_image,
    count_video,
    list_cameras,
    rag_ask,
    record_clip,
    transcribe,
    video_size,
)
from app.purge import purge_expired

router = APIRouter(
    prefix="/v1", tags=["v1"], dependencies=[Depends(rate_limit)]
)
MEDIA_DIR = DB_PATH.parent / "media"
EXTRA_KEYS = (
    "by_class_direction",
    "passages",
    "duration_s",
    "processing_s",
    "speed_kmh",
)
MAX_UPLOAD_BYTES = 50 * 1024 * 1024
MAX_AUDIO_BYTES = 5 * 1024 * 1024
CONFIANCE_CAMERA = 0.25  # seuil retenu par Hajar (ml/params.yaml)
LIGNE_HAUTEUR_PROPORTION = 0.6  # ligne horizontale à 60 % de la hauteur
LIGNE_MARGE_LARGEUR = 0.05  # de 5 % à 95 % de la largeur
ALLOWED_MEDIA = {
    ".mp4": "video/mp4",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


def _magic_ok(content: bytes, suffix: str) -> bool:
    """Vérifie la signature du fichier, au-delà du type MIME déclaré par le client."""
    if suffix == ".mp4":
        return len(content) >= 12 and content[4:8] == b"ftyp"
    if suffix in {".jpg", ".jpeg"}:
        return content.startswith(b"\xff\xd8\xff")
    return content.startswith(b"\x89PNG\r\n\x1a\n")


def _save_upload(upload: UploadFile, job_id: str) -> str:
    """Valide le type MIME, la signature et la taille (50 Mo), puis écrit sur le volume."""
    suffix = Path(upload.filename or "").suffix.lower()
    if ALLOWED_MEDIA.get(suffix) != upload.content_type:
        raise HTTPException(
            status_code=422, detail="Formats acceptés : vidéo MP4, image JPG ou PNG"
        )
    content = upload.file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Fichier trop volumineux (50 Mo maximum)")
    if not _magic_ok(content, suffix):
        raise HTTPException(status_code=422, detail="Contenu du fichier invalide")
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    path = MEDIA_DIR / f"{job_id}{suffix}"
    path.write_bytes(content)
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
    counted = None
    if result is not None:
        extras = (
            {k: v for k, v in json.loads(result.extras).items() if k in EXTRA_KEYS}
            if result.extras
            else {}
        )
        annotated = result.annotated_path and Path(result.annotated_path).is_file()
        counted = CountOut(
            total=result.total,
            by_class=json.loads(result.by_class),
            by_direction=json.loads(result.by_direction),
            annotated_video_url=f"/v1/jobs/{job.id}/video" if annotated else None,
            **extras,
        )
    return JobOut(
        job_id=job.id,
        status=JobStatus(job.status),
        progress=job.progress,
        result=counted,
        error=job.error,
    )


def run_job(job_id: str, path: str, line: list[int], confidence: float) -> None:
    """Tâche de fond : met à jour le job puis appelle le comptage du Membre 1."""
    annotated = str(Path(path).with_suffix(".annote.mp4"))
    with SessionLocal() as db:
        job = db.get(CountingJob, job_id)
        if job is None:
            return
        job.status = JobStatus.running.value
        job.progress = 0.05
        db.commit()
        last_progress = 0.0

        def progression(p: float) -> None:
            nonlocal last_progress
            if p - last_progress < 0.02 and p < 1.0:
                return
            last_progress = p
            job.progress = 0.05 + 0.9 * p
            db.commit()

        try:
            counted = count_video(
                path, line, confidence, annotated_path=annotated, on_progress=progression
            )
            extras = {
                k: getattr(counted, k)
                for k in EXTRA_KEYS
                if getattr(counted, k) is not None
            }
            db.add(
                CountResult(
                    job_id=job_id,
                    total=counted.total,
                    by_class=json.dumps(counted.by_class),
                    by_direction=json.dumps(counted.by_direction),
                    extras=json.dumps(extras, ensure_ascii=False),
                    annotated_path=annotated if Path(annotated).is_file() else None,
                )
            )
            job.status = JobStatus.done.value
            job.progress = 1.0
        except Exception as exc:  # noqa: BLE001
            Path(annotated).unlink(missing_ok=True)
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


@router.get("/jobs/{job_id}/video")
def get_job_video(
    job_id: str,
    db: Session = Depends(get_db),
    user: UserOut = Depends(current_user),
) -> FileResponse:
    """Vidéo annotée d'un job (même contrôle de propriétaire que /v1/jobs/{job_id})."""
    job = db.get(CountingJob, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job introuvable")
    if job.owner_id != user.id and user.role != Role.admin:
        raise HTTPException(status_code=403, detail="Job appartient à un autre compte")
    result = db.scalar(select(CountResult).where(CountResult.job_id == job_id))
    if (
        result is None
        or not result.annotated_path
        or not Path(result.annotated_path).is_file()
    ):
        raise HTTPException(status_code=404, detail="Vidéo annotée indisponible")
    return FileResponse(result.annotated_path, media_type="video/mp4")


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


@router.post("/cameras/{camera_id}/record", response_model=JobOut, status_code=202)
def camera_record(
    camera_id: str,
    background_tasks: BackgroundTasks,
    payload: CameraRecordIn | None = None,
    db: Session = Depends(get_db),
    user: UserOut = Depends(current_user),
) -> JobOut:
    """Enregistre un extrait d'une caméra et l'analyse comme une vidéo : même pipeline (job,
    progression, vidéo annotée, purge 24 h) que POST /v1/count/video."""
    duration = payload.duration_seconds if payload is not None else 20
    try:
        connue = any(c.id == camera_id for c in list_cameras())
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if not connue:
        raise HTTPException(status_code=404, detail="Caméra inconnue ou hors service")

    job_id = str(uuid.uuid4())
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    dest = MEDIA_DIR / f"{job_id}.mp4"
    try:
        record_clip(camera_id, duration, str(dest))
    except IntegrationUnavailable as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    largeur, hauteur = video_size(str(dest))
    y = round(hauteur * LIGNE_HAUTEUR_PROPORTION)
    ligne = [round(largeur * LIGNE_MARGE_LARGEUR), y, round(largeur * (1 - LIGNE_MARGE_LARGEUR)), y]

    job = CountingJob(
        id=job_id, owner_id=user.id, status=JobStatus.pending.value, model_version="yolo-preentraine"
    )
    db.add(job)
    db.flush()
    media = MediaFile(owner_id=user.id, path=str(dest), kind="video")
    db.add(media)
    db.flush()
    job.media_id = media.id
    db.commit()
    background_tasks.add_task(run_job, job_id, str(dest), ligne, CONFIANCE_CAMERA)
    background_tasks.add_task(purge_expired)
    return _job_out(db, job)


@router.post("/admin/purge")
def purge_now(admin: UserOut = Depends(require_admin)) -> dict[str, int]:
    """Purge manuelle des médias de plus de 24 h (admin uniquement)."""
    return {"deleted": purge_expired()}


@router.post("/rag/transcribe")
def rag_transcribe(
    file: UploadFile = File(...),
    user: UserOut = Depends(current_user),
) -> dict[str, str]:
    """Transcription vocale via Mehdi : le fichier temporaire est toujours supprimé."""
    if not (file.content_type or "").startswith("audio/"):
        raise HTTPException(status_code=422, detail="Fichier audio attendu")
    content = file.file.read(MAX_AUDIO_BYTES + 1)
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=413, detail="Fichier audio trop volumineux (5 Mo maximum)"
        )
    suffix = Path(file.filename or "").suffix or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(content)
        temp_path = tmp.name
    try:
        return transcribe(temp_path)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    finally:
        Path(temp_path).unlink(missing_ok=True)


@router.get("/rag/documents")
def rag_list_documents(admin: UserOut = Depends(require_admin)) -> list[dict]:
    """Liste des documents du corpus (admin uniquement)."""
    try:
        return corpus_list_documents()
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/rag/documents", status_code=status.HTTP_201_CREATED)
def rag_add_document(
    file: UploadFile = File(...),
    name: str = Form(""),
    admin: UserOut = Depends(require_admin),
) -> dict:
    """Ajoute un document au corpus (admin uniquement)."""
    with tempfile.NamedTemporaryFile(
        suffix=Path(file.filename or "").suffix, delete=False
    ) as tmp:
        tmp.write(file.file.read())
        temp_path = tmp.name
    try:
        return corpus_add_document(temp_path, name or file.filename or "")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    finally:
        Path(temp_path).unlink(missing_ok=True)


@router.delete("/rag/documents/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def rag_delete_document(doc_id: str, admin: UserOut = Depends(require_admin)) -> None:
    """Supprime un document du corpus (admin uniquement)."""
    try:
        corpus_delete_document(doc_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Document introuvable") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/rag/documents/reindex", status_code=status.HTTP_202_ACCEPTED)
def rag_reindex(admin: UserOut = Depends(require_admin)) -> dict:
    """Lance la réindexation du corpus en tâche de fond (admin uniquement)."""
    try:
        return corpus_reindex()
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/rag/status")
def rag_status(admin: UserOut = Depends(require_admin)) -> dict:
    """État de la réindexation et dernières mesures de qualité (admin uniquement)."""
    try:
        return {**corpus_status(), "quality": corpus_quality()}
    except IntegrationUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id, email=user.email, role=Role(user.role), active=user.active
    )


def _count_active_admins(db: Session) -> int:
    return (
        db.scalar(
            select(func.count(User.id)).where(
                User.role == Role.admin.value, User.active.is_(True)
            )
        )
        or 0
    )


def _protect_last_admin(db: Session, target: User) -> None:
    if target.role == Role.admin.value and target.active and _count_active_admins(db) <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Le dernier administrateur ne peut être ni supprimé, ni désactivé, ni rétrogradé",
        )


@router.post("/admin/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def admin_create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    admin: UserOut = Depends(require_admin),
) -> UserOut:
    """Crée un compte utilisateur ou administrateur (admin uniquement)."""
    if db.scalar(select(User).where(User.email == payload.email)) is not None:
        raise HTTPException(status_code=409, detail="Cet email est déjà utilisé")
    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=payload.role.value,
        active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.patch("/admin/users/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: int,
    payload: UserPatch,
    db: Session = Depends(get_db),
    admin: UserOut = Depends(require_admin),
) -> UserOut:
    """Modifie partiellement un compte (rôle, actif, email)."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user.id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Action interdite sur son propre compte",
        )
    if payload.email is not None and payload.email != user.email:
        if db.scalar(select(User).where(User.email == payload.email)) is not None:
            raise HTTPException(status_code=409, detail="Cet email est déjà utilisé")
        user.email = payload.email
    if payload.role is not None or payload.active is False:
        _protect_last_admin(db, user)
    if payload.role is not None:
        user.role = payload.role.value
    if payload.active is not None:
        user.active = payload.active
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.delete("/admin/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: UserOut = Depends(require_admin),
) -> None:
    """Supprime un compte (admin uniquement)."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user.id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Action interdite sur son propre compte",
        )
    _protect_last_admin(db, user)
    db.delete(user)
    db.commit()


@router.post("/admin/users/{user_id}/reset-password")
def admin_reset_password(
    user_id: int,
    db: Session = Depends(get_db),
    admin: UserOut = Depends(require_admin),
) -> dict[str, str]:
    """Génère un mot de passe temporaire, renvoyé une seule fois."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user.id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Action interdite sur son propre compte",
        )
    password = secrets.token_urlsafe(12)
    user.hashed_password = hash_password(password)
    db.commit()
    return {"password": password}
