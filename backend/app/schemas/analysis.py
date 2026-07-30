from pydantic import BaseModel, Field


class TextAnalysisRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


class Metrics(BaseModel):
    burstiness: float
    vocabulary_richness: float
    repetition_score: float
    avg_sentence_length: float


class DetectFlagOut(BaseModel):
    text: str
    severity: str


class DetectResponse(BaseModel):
    human_score: int
    ai_probability: int
    flags: list[DetectFlagOut]
    metrics: Metrics


class HumanizeResponse(BaseModel):
    original_text: str
    humanized_text: str
    score_before: int
    score_after: int
    metrics_before: Metrics
    metrics_after: Metrics
