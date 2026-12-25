"""Erreurs que l'API transforme en 503."""
import sys


class ServiceIndisponible(RuntimeError):
    """Qdrant, le LLM, 511NY ou un modèle ne répond pas."""


def indisponible(message: str) -> Exception:
    """Erreur à lever quand un service manque.

    L'API ne convertit en 503 que sa propre classe IntegrationUnavailable. On l'utilise
    si l'API tourne, sinon (scripts, tests) on garde ServiceIndisponible.
    """
    api = sys.modules.get("app.integrations")
    classe = getattr(api, "IntegrationUnavailable", ServiceIndisponible)
    return classe(message)
