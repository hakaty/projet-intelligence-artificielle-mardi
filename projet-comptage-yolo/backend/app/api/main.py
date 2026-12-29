"""API de comptage de véhicules : point d'entrée FastAPI.

Lancement : python -m uvicorn app.api.main:app --reload
Documentation interactive : http://localhost:8000/docs
"""
import os
import threading
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.api.ratelimit import rate_limit
from app.api.routes import router as v1_router
from app.api.schemas import HealthOut, Token, UserOut
from app.api.security import (
    authenticate,
    create_access_token,
    current_user,
    list_users,
    require_admin,
    seed_users,
)
from app.db import SessionLocal, get_db, init_db
from app.integrations import prechauffer_assistant
from app.purge import purge_expired

VERSION = "0.1.0"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Crée les tables et les comptes une seule fois, au démarrage."""
    init_db()
    with SessionLocal() as db:
        seed_users(db)
    purge_expired()
    # Thread démon : ne bloque jamais le démarrage ni /health. ASSISTANT_PRECHAUFFAGE=0
    # le désactive (tests, CI) pour qu'aucun test ne télécharge de modèle.
    if os.environ.get("ASSISTANT_PRECHAUFFAGE", "1") != "0":
        threading.Thread(target=prechauffer_assistant, daemon=True).start()
    yield


app = FastAPI(
    title="Vehicle Counting API",
    version=VERSION,
    description="Comptage de véhicules avec YOLO pré-entraîné.",
    lifespan=lifespan,
)
app.include_router(v1_router)


@app.get("/health", response_model=HealthOut)
def health() -> HealthOut:
    """Vérifie que le service répond (utilisé lors du déploiement)."""
    return HealthOut(status="ok", version=VERSION)


@app.post("/auth/token", response_model=Token)
def login(
    form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
) -> Token:
    """Connexion : email + mot de passe sont échangés contre un jeton JWT."""
    user = authenticate(db, form.username, form.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Identifiants invalides"
        )
    return Token(access_token=create_access_token(user.email, user.role))


@app.get("/v1/me", response_model=UserOut, dependencies=[Depends(rate_limit)])
def me(user: UserOut = Depends(current_user)) -> UserOut:
    """Renvoie le profil du porteur du jeton (route protégée de démonstration)."""
    return user


@app.get("/v1/admin/users", response_model=list[UserOut], dependencies=[Depends(rate_limit)])
def admin_users(
    users: list[UserOut] = Depends(list_users),
    admin: UserOut = Depends(require_admin),
) -> list[UserOut]:
    """Supervision : liste des comptes, réservée au rôle admin."""
    return users
