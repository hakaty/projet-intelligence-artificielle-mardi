"""Limite simple de requêtes : 60 appels par minute et par adresse IP.

Pas de dépendance supplémentaire : un compteur glissant en mémoire suffit pour
protéger les routes coûteuses. En production multi-workers, on remplacera ce
dict par Redis en gardant la même interface de dépendance.
"""
from __future__ import annotations

from collections import defaultdict, deque
from time import monotonic

from fastapi import HTTPException, Request, status

WINDOW_SECONDS = 60
LIMIT_PER_WINDOW = 60
_hits: dict[str, deque[float]] = defaultdict(deque)


async def rate_limit(request: Request) -> None:
    """Refuse la 61e requête d'une même IP dans la fenêtre (429)."""
    client = request.client.host if request.client else "unknown"
    hits = _hits[client]
    now = monotonic()
    while hits and hits[0] <= now - WINDOW_SECONDS:
        hits.popleft()
    if len(hits) >= LIMIT_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Trop de requêtes, réessayez dans une minute",
        )
    hits.append(now)
