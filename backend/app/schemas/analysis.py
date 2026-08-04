from datetime import datetime

from pydantic import BaseModel, Field


class TextAnalysisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


class HumanizeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)
    intensity: str = Field(default="moderate", description="light | moderate | deep")
    tone: str | None = Field(default=None, description="professional | casual | academic")


class Metrics(BaseModel):
    burstiness: float
    vocabulary_richness: float
    repetition_score: float
    avg_sentence_length: float


class ReadabilityOut(BaseModel):
    flesch_reading_ease: float
    grade_level: float


class DetectFlagOut(BaseModel):
    text: str
    severity: str


class DetectResponse(BaseModel):
    human_score: int
    ai_probability: int
    flags: list[DetectFlagOut]
    metrics: Metrics
    powered_by: str  # "groq" | "heuristic" — quel moteur a REELLEMENT repondu a cette requete


class DetectHistoryOut(BaseModel):
    id: int
    text: str
    human_score: int
    ai_probability: int
    flags: list[DetectFlagOut]
    metrics: Metrics
    created_at: datetime

    model_config = {"from_attributes": True}


class HumanizeResponse(BaseModel):
    original_text: str
    humanized_text: str
    score_before: int
    score_after: int
    metrics_before: Metrics
    metrics_after: Metrics
    readability_before: ReadabilityOut
    readability_after: ReadabilityOut
    powered_by: str  # "groq" | "heuristic"


class HumanizeHistoryOut(BaseModel):
    id: int
    original_text: str
    humanized_text: str
    score_before: int
    score_after: int
    intensity: str
    tone: str | None
    metrics_before: Metrics
    metrics_after: Metrics
    readability_before: ReadabilityOut
    readability_after: ReadabilityOut
    created_at: datetime

    model_config = {"from_attributes": True}
