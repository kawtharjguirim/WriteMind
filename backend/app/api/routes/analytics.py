from collections import OrderedDict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, union_all
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import DetectHistoryEntry, Document, HumanizeHistoryEntry, KnowledgeSource, User
from app.schemas.analytics import AnalyticsSummary, DocumentStats, KnowledgeStats, TimeseriesPoint, TimeseriesResponse

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _score_rows(db: Session, user_id: int) -> list[tuple[datetime, int]]:
    """Toutes les analyses Detector/Humanizer de l'utilisateur, avec leur
    date, sous forme de (created_at, score). C'est la meme source que
    routes/dashboard.py: Document.human_score n'est jamais rempli en
    pratique (le Detector et l'Humanizer sont des outils autonomes, sans
    document associe dans l'UI)."""
    detect_rows = (
        db.query(DetectHistoryEntry.created_at, DetectHistoryEntry.human_score)
        .filter(DetectHistoryEntry.owner_id == user_id)
        .all()
    )
    humanize_rows = (
        db.query(HumanizeHistoryEntry.created_at, HumanizeHistoryEntry.score_after)
        .filter(HumanizeHistoryEntry.owner_id == user_id)
        .all()
    )
    return [(created_at, score) for created_at, score in [*detect_rows, *humanize_rows]]


def _avg_human_score(db: Session, user_id: int) -> float:
    detect_scores = select(DetectHistoryEntry.human_score.label("score")).where(
        DetectHistoryEntry.owner_id == user_id
    )
    humanize_scores = select(HumanizeHistoryEntry.score_after.label("score")).where(
        HumanizeHistoryEntry.owner_id == user_id
    )
    combined = union_all(detect_scores, humanize_scores).subquery()
    return db.query(func.coalesce(func.avg(combined.c.score), 0)).scalar() or 0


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
    avg_score = _avg_human_score(db, current_user.id)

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


GRANULARITIES = {"day", "month", "year"}


def _period_key(dt: datetime, granularity: str) -> str:
    if granularity == "day":
        return dt.strftime("%Y-%m-%d")
    if granularity == "month":
        return dt.strftime("%Y-%m")
    return dt.strftime("%Y")


def _build_period_range(granularity: str) -> list[str]:
    """Genere la liste ordonnee des periodes a afficher (avec des zeros pour
    les periodes sans activite, plutot que de sauter des points sur la
    courbe — un vrai zero honnete, pas une donnee inventee)."""
    now = datetime.now(timezone.utc)

    if granularity == "day":
        return [(now - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(13, -1, -1)]

    if granularity == "month":
        keys = []
        year, month = now.year, now.month
        for i in range(11, -1, -1):
            m = month - i
            y = year
            while m <= 0:
                m += 12
                y -= 1
            keys.append(f"{y:04d}-{m:02d}")
        return keys

    # year
    return [str(now.year - i) for i in range(4, -1, -1)]


@router.get("/timeseries", response_model=TimeseriesResponse)
def get_analytics_timeseries(
    granularity: str = "day",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if granularity not in GRANULARITIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"granularity must be one of: {', '.join(sorted(GRANULARITIES))}",
        )

    periods = _build_period_range(granularity)
    buckets: "OrderedDict[str, dict]" = OrderedDict(
        (p, {"documents_created": 0, "words_written": 0, "scores": []}) for p in periods
    )

    documents = (
        db.query(Document.created_at, Document.word_count)
        .filter(Document.owner_id == current_user.id)
        .all()
    )

    for created_at, word_count in documents:
        # SQLite renvoie des datetimes naifs; on les traite comme UTC (c'est
        # ce que server_default=func.now() y stocke de toute facon).
        dt = created_at if created_at.tzinfo else created_at.replace(tzinfo=timezone.utc)
        key = _period_key(dt, granularity)
        bucket = buckets.get(key)
        if bucket is None:
            continue  # document plus ancien que la fenetre affichee
        bucket["documents_created"] += 1
        bucket["words_written"] += word_count or 0

    # Le score est bucketise separement, a partir des analyses Detector/
    # Humanizer plutot que des documents (voir _score_rows).
    for created_at, score in _score_rows(db, current_user.id):
        if not score or score <= 0:
            continue
        dt = created_at if created_at.tzinfo else created_at.replace(tzinfo=timezone.utc)
        key = _period_key(dt, granularity)
        bucket = buckets.get(key)
        if bucket is None:
            continue
        bucket["scores"].append(score)

    points = [
        TimeseriesPoint(
            period=period,
            documents_created=b["documents_created"],
            words_written=b["words_written"],
            avg_human_score=round(sum(b["scores"]) / len(b["scores"]), 1) if b["scores"] else None,
        )
        for period, b in buckets.items()
    ]

    return TimeseriesResponse(granularity=granularity, points=points)
