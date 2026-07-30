from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import Document, KnowledgeSource, User
from app.schemas.analytics import AnalyticsSummary, DocumentStats, KnowledgeStats

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc_query = db.query(Document).filter(Document.owner_id == current_user.id)

    total_docs = doc_query.count()
    draft_docs = doc_query.filter(Document.status == "draft").count()
    published_docs = doc_query.filter(Document.status == "published").count()
    total_words = (
        db.query(func.coalesce(func.sum(Document.word_count), 0))
        .filter(Document.owner_id == current_user.id)
        .scalar()
        or 0
    )
    avg_score = (
        db.query(func.coalesce(func.avg(Document.human_score), 0))
        .filter(Document.owner_id == current_user.id, Document.human_score > 0)
        .scalar()
        or 0
    )

    source_query = db.query(KnowledgeSource).filter(KnowledgeSource.owner_id == current_user.id)
    total_sources = source_query.count()
    pinned_sources = source_query.filter(KnowledgeSource.pinned.is_(True)).count()
    indexed_sources = source_query.filter(KnowledgeSource.status == "indexed").count()
    problem_sources = total_sources - indexed_sources
    total_chunks = (
        db.query(func.coalesce(func.sum(KnowledgeSource.chunk_count), 0))
        .filter(KnowledgeSource.owner_id == current_user.id)
        .scalar()
        or 0
    )

    return AnalyticsSummary(
        documents=DocumentStats(
            total=total_docs,
            draft=draft_docs,
            published=published_docs,
            total_words=int(total_words),
            avg_human_score=round(avg_score),
        ),
        knowledge_base=KnowledgeStats(
            total_sources=total_sources,
            pinned_sources=pinned_sources,
            total_chunks=int(total_chunks),
            indexed_sources=indexed_sources,
            unsupported_or_failed_sources=problem_sources,
        ),
    )