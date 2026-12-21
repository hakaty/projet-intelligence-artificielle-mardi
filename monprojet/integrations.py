"""Ponts vers les modules livrés par les autres membres.

Tant qu'un module n'est pas livré, on lève IntegrationUnavailable et l'API répond
503 avec un message explicite : le contrat existe déjà, l'implémentation arrivera.
Les tests pourront remplacer ces fonctions (monkeypatch) sans toucher aux routes.
"""
from __future__ import annotations

import importlib

from monprojet.api.schemas import CameraOut, CountOut, DetectionOut, RagAskOut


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
    return _call("monprojet.inference", "count_image", path, confidence)


def count_video(path: str, line: list[int], confidence: float) -> CountOut:
    """Membre 1 : comptage sur une vidéo (total, par classe, par direction)."""
    return _call("monprojet.inference", "count_video", path, line, confidence)


def rag_ask(question: str, top_k: int) -> RagAskOut:
    """Membre 4 : question/réponse avec sources règlementaires."""
    return _call("monprojet.rag_service", "ask", question, top_k)


def list_cameras() -> list[CameraOut]:
    """Membre 4 : caméras 511NY disponibles."""
    return _call("monprojet.rag_service", "list_cameras")


def capture_camera(camera_id: str, duration_seconds: int) -> DetectionOut:
    """Membre 4 : capture courte depuis une caméra."""
    return _call("monprojet.rag_service", "capture_camera", camera_id, duration_seconds)
