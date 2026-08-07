from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select, union_all
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import Activity, DetectHistoryEntry, Document, HumanizeHistoryEntry, User
from app.schemas.dashboard import ActivityOut, DashboardStats, DashboardSummary
from app.schemas.documents import DocumentListItem

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _avg_writing_score(db: Session, user_id: int) -> float:
    """Le Detector et l'Humanizer sont des outils autonomes (coller du texte
    / uploader un fichier) sans notion de document associe dans l'UI —
    Document.human_score n'est donc jamais rempli en pratique. Le score
    "reel" vecu par l'utilisateur vit dans DetectHistoryEntry.human_score et
    HumanizeHistoryEntry.score_after, remplis a chaque passage. On calcule
    la moyenne sur l'union des deux plutot que sur les documents."""
    detect_scores = select(DetectHistoryEntry.human_score.label("score")).where(
        DetectHistoryEntry.owner_id == user_id
    )
    humanize_scores = select(HumanizeHistoryEntry.score_after.label("score")).where(
        HumanizeHistoryEntry.owner_id == user_id
    )
    combined = union_all(detect_scores, humanize_scores).subquery()
    return db.query(func.coalesce(func.avg(combined.c.score), 0)).scalar() or 0


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    documents_created = (
        db.query(func.count(Document.id)).filter(Document.owner_id == current_user.id).scalar() or 0
    )
    words_this_month = (
        db.query(func.coalesce(func.sum(Document.word_count), 0))
        .filter(Document.owner_id == current_user.id, Document.updated_at >= month_start)
        .scalar()
        or 0
    )
    avg_score_row = _avg_writing_score(db, current_user.id)

    stats = DashboardStats(
        documents_created=documents_created,
        words_this_month=int(words_this_month),
        time_saved_hours=round(documents_created * 1.2),  # heuristique simple pour la demo
        avg_writing_score=round(avg_score_row),
    )

    recent_documents = (
        db.query(Document)
        .filter(Document.owner_id == current_user.id)
        .order_by(Document.updated_at.desc())
        .limit(6)
        .all()
    )

    recent_activity_rows = (
        db.query(Activity)
        .filter(Activity.actor_id == current_user.id)
        .order_by(Activity.created_at.desc())
        .limit(6)
        .all()
    )
    recent_activity = [
        ActivityOut(actor_name=current_user.full_name, action=row.action, created_at=row.created_at)
        for row in recent_activity_rows
    ]

    return DashboardSummary(
        stats=stats,
        recent_documents=[DocumentListItem.model_validate(d) for d in recent_documents],
        recent_activity=recent_activity,
    )
