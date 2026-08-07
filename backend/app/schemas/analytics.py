from pydantic import BaseModel


class DocumentStats(BaseModel):
    total: int
    draft: int
    published: int
    total_words: int
    avg_human_score: int  # moyenne des scores Detector/Humanizer, 0 si aucun n'existe encore


class KnowledgeStats(BaseModel):
    total_sources: int
    pinned_sources: int
    total_chunks: int
    indexed_sources: int
    unsupported_or_failed_sources: int


class AnalyticsSummary(BaseModel):
    documents: DocumentStats
    knowledge_base: KnowledgeStats


class TimeseriesPoint(BaseModel):
    period: str  # "2026-07-25" (day) | "2026-07" (month) | "2026" (year)
    documents_created: int
    words_written: int
    avg_human_score: float | None = None  # None quand aucune analyse Detector/Humanizer ne tombe dans cette periode


class TimeseriesResponse(BaseModel):
    granularity: str  # "day" | "month" | "year"
    points: list[TimeseriesPoint]
