from pydantic import BaseModel


class DocumentStats(BaseModel):
    total: int
    draft: int
    published: int
    total_words: int
    avg_human_score: int  # 0 si aucun document n'a encore ete note


class KnowledgeStats(BaseModel):
    total_sources: int
    pinned_sources: int
    total_chunks: int
    indexed_sources: int
    unsupported_or_failed_sources: int


class AnalyticsSummary(BaseModel):
    documents: DocumentStats
    knowledge_base: KnowledgeStats
