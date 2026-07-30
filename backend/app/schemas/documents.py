from datetime import datetime

from pydantic import BaseModel, Field


class DocumentCreate(BaseModel):
    title: str = Field(default="Untitled document", max_length=255)


class DocumentUpdate(BaseModel):
    """Tous les champs sont optionnels: le front n'envoie que ce qui a change (autosave)."""

    title: str | None = Field(default=None, max_length=255)
    content: str | None = None
    status: str | None = None


class DocumentListItem(BaseModel):
    id: int
    title: str
    status: str
    word_count: int
    human_score: int
    updated_at: datetime

    model_config = {"from_attributes": True}


class DocumentDetail(DocumentListItem):
    content: str
    created_at: datetime
    share_token: str | None = None


class ShareOut(BaseModel):
    share_token: str


class PublicDocumentOut(BaseModel):
    title: str
    content: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class CommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class CommentOut(BaseModel):
    id: int
    content: str
    author_name: str
    created_at: datetime
