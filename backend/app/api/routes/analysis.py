from dataclasses import asdict

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.db.models import User
from app.schemas.analysis import DetectResponse, HumanizeResponse, TextAnalysisRequest
from app.services.ai_provider import get_ai_provider

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/humanize", response_model=HumanizeResponse)
def humanize_text(
    payload: TextAnalysisRequest,
    current_user: User = Depends(get_current_user),
):
    provider = get_ai_provider()
    result = provider.humanize(payload.text)
    return HumanizeResponse(
        original_text=result.original_text,
        humanized_text=result.humanized_text,
        score_before=result.score_before,
        score_after=result.score_after,
        metrics_before=asdict(result.metrics_before),
        metrics_after=asdict(result.metrics_after),
    )


@router.post("/detect", response_model=DetectResponse)
def detect_text(
    payload: TextAnalysisRequest,
    current_user: User = Depends(get_current_user),
):
    provider = get_ai_provider()
    result = provider.detect(payload.text)
    return DetectResponse(
        human_score=result.human_score,
        ai_probability=result.ai_probability,
        flags=[{"text": f.text, "severity": f.severity} for f in result.flags],
        metrics=asdict(result.metrics),
    )
