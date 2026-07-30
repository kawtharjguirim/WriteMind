from datetime import datetime

from pydantic import BaseModel

from app.schemas.documents import DocumentListItem


class ActivityOut(BaseModel):
    actor_name: str
    action: str
    created_at: datetime


class DashboardStats(BaseModel):
    documents_created: int
    words_this_month: int
    time_saved_hours: int
    avg_writing_score: int


class DashboardSummary(BaseModel):
    stats: DashboardStats
    recent_documents: list[DocumentListItem]
    recent_activity: list[ActivityOut]
