"""Contrats d'échange de l'API : modèles Pydantic partagés avec le front et le RAG.

Tout ce qui est défini ici apparaît automatiquement dans /docs et /openapi.json :
c'est le contrat d'API livré aux autres membres à la fin du sprint 1.
"""
from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, Field


class Role(str, Enum):
    user = "user"
    admin = "admin"


class JobStatus(str, Enum):
    pending = "pending"
    running = "running"
    done = "done"
    failed = "failed"


class HealthOut(BaseModel):
    status: str
    version: str


class UserCreate(BaseModel):
    email: str = Field(min_length=5)
    password: str = Field(min_length=8)
    role: Role = Role.user


class UserOut(BaseModel):
    id: int
    email: str
    role: Role
    active: bool | None = None


class UserPatch(BaseModel):
    email: str | None = Field(default=None, min_length=5)
    role: Role | None = None
    active: bool | None = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class DetectionBox(BaseModel):
    label: str
    confidence: float = Field(ge=0, le=1)
    x1: float
    y1: float
    x2: float
    y2: float
    track_id: int | None = None


class DetectionOut(BaseModel):
    boxes: list[DetectionBox]
    counts: dict[str, int]


class CountOut(BaseModel):
    total: int
    by_class: dict[str, int]
    by_direction: dict[str, int]
    by_class_direction: dict[str, dict[str, int]] | None = None
    passages: list[dict] | None = None
    duration_s: float | None = None
    processing_s: float | None = None
    speed_kmh: dict[str, float] | None = None
    annotated_video_url: str | None = None


class JobOut(BaseModel):
    job_id: str
    status: JobStatus
    progress: float = Field(default=0, ge=0, le=1)
    result: CountOut | None = None
    error: str | None = None


class JobListOut(BaseModel):
    jobs: list[JobOut]


class RagAskIn(BaseModel):
    question: str = Field(min_length=3)
    top_k: int = Field(default=5, ge=1, le=20)


class SourceOut(BaseModel):
    document: str
    article: str
    excerpt: str
    score: float | None = None


class RagAskOut(BaseModel):
    answer: str
    sources: list[SourceOut]


class CameraOut(BaseModel):
    id: str
    name: str
    location: str | None = None


class CameraCaptureIn(BaseModel):
    camera_id: str
    duration_seconds: int = Field(default=30, ge=10, le=60)


class CameraRecordIn(BaseModel):
    duration_seconds: int = Field(default=20, ge=10, le=60)
