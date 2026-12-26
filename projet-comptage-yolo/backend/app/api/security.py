"""Authentification JWT et autorisation par rôle.

Mot de passe haché avec bcrypt (jamais stocké en clair), jeton JWT signé en HS256
contenant sub / role / exp. Un jeton absent ou invalide donne 401 ; un jeton valide
sans le rôle admin donne 403. Les comptes sont lus dans la table SQLite.
"""
from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.schemas import Role, UserOut
from app.db import User, get_db

SECRET_KEY = os.environ.get("JWT_SECRET", "dev-secret-a-changer-en-production")
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD")
ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 30

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")


def hash_password(password: str) -> str:
    """Renvoie le hash bcrypt (avec sel) d'un mot de passe."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    """Vérifie un mot de passe contre son hash, sans le stocker en clair."""
    return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))


def seed_users(db: Session) -> None:
    """Insère les comptes de démonstration seulement si DEMO_PASSWORD est défini."""
    if not DEMO_PASSWORD:
        return
    for email, role in [
        ("user@exemple.ma", Role.user),
        ("admin@exemple.ma", Role.admin),
    ]:
        if db.scalar(select(User).where(User.email == email)) is None:
            db.add(
                User(
                    email=email,
                    hashed_password=hash_password(DEMO_PASSWORD),
                    role=role.value,
                )
            )
    db.commit()


def authenticate(db: Session, email: str, password: str) -> User | None:
    """Renvoie l'utilisateur si le couple email/mot de passe est correct."""
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.active or not verify_password(password, user.hashed_password):
        return None
    return user


def list_users(db: Session = Depends(get_db)) -> list[UserOut]:
    """Renvoie les comptes (sans les mots de passe hachés) pour l'admin."""
    return [
        UserOut(id=user.id, email=user.email, role=Role(user.role), active=user.active)
        for user in db.scalars(select(User))
    ]


def create_access_token(email: str, role: str) -> str:
    """Crée un jeton signé : sub, role et date d'expiration."""
    payload = {
        "sub": email,
        "role": role,
        "exp": datetime.now(UTC) + timedelta(minutes=ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> UserOut:
    """Dépendance : décode le Bearer token et renvoie l'utilisateur (401 sinon)."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton invalide ou expiré",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = db.scalar(select(User).where(User.email == payload.get("sub", "")))
    if user is None or not user.active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Utilisateur inconnu"
        )
    return UserOut(id=user.id, email=user.email, role=Role(user.role), active=user.active)


def require_admin(user: UserOut = Depends(current_user)) -> UserOut:
    """Dépendance : refuse un utilisateur authentifié qui n'est pas admin (403)."""
    if user.role != Role.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Réservé aux administrateurs"
        )
    return user
