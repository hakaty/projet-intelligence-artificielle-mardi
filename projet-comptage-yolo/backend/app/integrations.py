"""Ponts vers les modules livrés par les autres membres.

Tant qu'un module n'est pas livré, on lève IntegrationUnavailable et l'API répond
503 avec un message explicite : le contrat existe déjà, l'implémentation arrivera.
Les modules des autres membres renvoient des dict : on les valide ici avec les schémas
Pydantic, pour que le reste de l'API manipule toujours des objets typés.
"""
from __future__ import annotations

import importlib
from pathlib import Path

from app.api.schemas import CameraOut, CountOut, DetectionOut, RagAskOut


class IntegrationUnavailable(RuntimeError):
    """Le module d'un autre membre n'est pas encore disponible."""


def _call(module: str, symbol: str, *args, **kwargs):
    try:
        implementation = importlib.import_module(module)
    except ImportError as exc:
        raise IntegrationUnavailable(f"Module {module} non livré") from exc
    function = getattr(implementation, symbol, None)
    if function is None:
        raise IntegrationUnavailable(f"{module}.{symbol} non livré")
    return function(*args, **kwargs)


def count_image(path: str, confidence: float) -> DetectionOut:
    """Membre 1 : détection sur une image."""
    return DetectionOut.model_validate(
        _call("comptage.inference", "count_image", path, confidence)
    )


def count_video(
    path: str,
    line: list[int],
    confidence: float,
    annotated_path: str | None = None,
    on_progress=None,
) -> CountOut:
    """Membre 1 : comptage sur une vidéo (total, par classe, par direction et détails)."""
    kwargs = {}
    if annotated_path is not None:
        kwargs["annotated_path"] = annotated_path
    if on_progress is not None:
        kwargs["on_progress"] = on_progress
    return CountOut.model_validate(
        _call("comptage.inference", "count_video", path, line, confidence, **kwargs)
    )


def rag_ask(question: str, top_k: int) -> RagAskOut:
    """Membre 4 : question/réponse avec sources règlementaires."""
    return RagAskOut.model_validate(_call("assistant.service", "ask", question, top_k))


def prechauffer_assistant() -> None:
    """Membre 4 : charge les modèles de l'assistant en arrière-plan (voir app.api.main.lifespan).

    Le module RAG avale déjà ses propres erreurs (voir assistant.service.prechauffer) ; ne
    reste que le cas où le module lui-même n'est pas livré.
    """
    try:
        _call("assistant.service", "prechauffer")
    except IntegrationUnavailable:
        pass


def transcribe(path: str) -> dict:
    """Membre 4 : transcription vocale (le module supprime le fichier)."""
    return _call("assistant.voice", "transcribe", path)


def corpus_list_documents() -> list[dict]:
    """Membre 4 : liste des documents du corpus."""
    return _call("assistant.corpus_admin", "list_documents")


def corpus_add_document(path: str, name: str) -> dict:
    """Membre 4 : ajout d'un document au corpus."""
    return _call("assistant.corpus_admin", "add_document", path, name)


def corpus_delete_document(doc_id: str) -> None:
    """Membre 4 : suppression d'un document du corpus."""
    return _call("assistant.corpus_admin", "delete_document", doc_id)


def corpus_reindex() -> dict:
    """Membre 4 : réindexation du corpus en tâche de fond."""
    return _call("assistant.corpus_admin", "reindex")


def corpus_status() -> dict:
    """Membre 4 : état de la réindexation."""
    return _call("assistant.corpus_admin", "status")


def corpus_quality() -> dict:
    """Membre 4 : dernières mesures de qualité du RAG."""
    return _call("assistant.corpus_admin", "quality")


def list_cameras() -> list[CameraOut]:
    """Membre 4 : caméras 511NY disponibles."""
    return [CameraOut.model_validate(c) for c in _call("assistant.cameras", "list_cameras")]


def capture_camera(camera_id: str, duration_seconds: int) -> DetectionOut:
    """Membre 4 : capture courte depuis une caméra."""
    return DetectionOut.model_validate(
        _call("assistant.cameras", "capture_camera", camera_id, duration_seconds)
    )


def record_clip(camera_id: str, duration_seconds: int, dest: str) -> str:
    """Membre 4 : enregistre un extrait brut d'une caméra sur disque (pour un comptage vidéo)."""
    return str(_call("assistant.cameras", "record_clip", camera_id, duration_seconds, Path(dest)))


def video_size(path: str) -> tuple[int, int]:
    """Membre 1 : largeur, hauteur (pixels) d'une vidéo, pour construire une ligne en pixels."""
    largeur, hauteur, _fps, _frames = _call("comptage.inference", "lire_infos", path)
    return largeur, hauteur
