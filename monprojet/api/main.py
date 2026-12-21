"""API de comptage de véhicules : point d'entrée FastAPI.

Lancement : python -m uvicorn monprojet.api.main:app --reload
Documentation interactive : http://localhost:8000/docs
"""
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from monprojet.api.schemas import HealthOut, Token, UserOut
from monprojet.api.security import (
    authenticate,
    create_access_token,
    current_user,
    list_users,
    require_admin,
)

VERSION = "0.1.0"

app = FastAPI(
    title="Vehicle Counting API",
    version=VERSION,
    description="Comptage de véhicules avec YOLO pré-entraîné.",
)


@app.get("/health", response_model=HealthOut)
def health() -> HealthOut:
    """Vérifie que le service répond (utilisé lors du déploiement)."""
    return HealthOut(status="ok", version=VERSION)


@app.post("/auth/token", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends()) -> Token:
    """Connexion : email + mot de passe sont échangés contre un jeton JWT."""
    user = authenticate(form.username, form.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Identifiants invalides"
        )
    return Token(access_token=create_access_token(user))


@app.get("/v1/me", response_model=UserOut)
def me(user: UserOut = Depends(current_user)) -> UserOut:
    """Renvoie le profil du porteur du jeton (route protégée de démonstration)."""
    return user


@app.get("/v1/admin/users", response_model=list[UserOut])
def admin_users(admin: UserOut = Depends(require_admin)) -> list[UserOut]:
    """Supervision : liste des comptes, réservée au rôle admin."""
    return list_users()
