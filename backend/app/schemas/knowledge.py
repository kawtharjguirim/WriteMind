from datetime import datetime

from pydantic import BaseModel, Field


class SourceOut(BaseModel):
    id: int
    filename: str
    file_type: str
    size_bytes: int
    status: str
    chunk_count: int
    pinned: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SourceUpdate(BaseModel):
    """Tous les champs sont optionnels: on n'envoie que ce qui change (renommer et/ou epingler)."""

    filename: str | None = Field(default=None, min_length=1, max_length=255)
    pinned: bool | None = None


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000)


class Citation(BaseModel):
    source_id: int
    filename: str
    snippet: str


class AskResponse(BaseModel):
    answer: str
    citations: list[Citation]