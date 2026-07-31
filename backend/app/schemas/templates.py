from datetime import datetime

from pydantic import BaseModel, Field


class TemplateOut(BaseModel):
    id: str
    title: str
    category: str
    description: str


class UserTemplateCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    category: str = Field(default="Custom", max_length=100)
    description: str = Field(default="", max_length=500)
    document_id: int = Field(description="The document whose current content becomes the template")


class UserTemplateOut(BaseModel):
    id: int
    title: str
    category: str
    description: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TemplateGenerateRequest(BaseModel):
    context: str = Field(
        min_length=1,
        max_length=2000,
        description="Short brief describing what this document should be about.",
    )
