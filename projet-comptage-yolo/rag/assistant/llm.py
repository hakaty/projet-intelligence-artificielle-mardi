"""Appel au LLM : une API compatible OpenAI (Mistral par défaut), sinon Ollama en local."""
import logging
import os
import time

import httpx

from . import config
from .erreurs import indisponible

journal = logging.getLogger(__name__)


def fournisseurs() -> list[tuple[str, str, str]]:
    """(adresse, modèle, clé) dans l'ordre d'essai."""
    cle = os.environ.get("LLM_API_KEY", "").strip()
    local = (config.OLLAMA_URL, config.OLLAMA_MODELE, "ollama")
    return [(config.LLM_URL, config.LLM_MODELE, cle), local] if cle else [local]


def _envoyer(url: str, modele: str, cle: str, messages: list[dict]) -> httpx.Response:
    """Un appel, répété si l'API répond « trop de requêtes »."""
    for essai in range(config.LLM_ESSAIS):
        r = httpx.post(
            f"{url.rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {cle}"},
            json={"model": modele, "messages": messages, "temperature": 0, "max_tokens": 600},
            timeout=httpx.Timeout(120, connect=5),
        )
        if r.status_code != 429 or essai == config.LLM_ESSAIS - 1:
            break
        time.sleep(min(2 ** (essai + 1), 30))
    return r.raise_for_status()


def discuter(messages: list[dict]) -> str:
    for url, modele, cle in fournisseurs():
        try:
            r = _envoyer(url, modele, cle, messages)
            return r.json()["choices"][0]["message"]["content"].strip()
        except (httpx.HTTPError, KeyError, IndexError, ValueError, AttributeError) as e:
            # Le type d'erreur suffit : le détail pourrait contenir la requête.
            code = f" {e.response.status_code}" if isinstance(e, httpx.HTTPStatusError) else ""
            journal.warning("LLM %s indisponible : %s%s", modele, type(e).__name__, code)
    raise indisponible("Aucun LLM disponible : vérifier LLM_API_KEY ou démarrer Ollama")
