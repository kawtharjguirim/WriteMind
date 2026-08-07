import json
from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import DetectHistoryEntry, HumanizeHistoryEntry, User
from app.schemas.analysis import (
    DetectHistoryOut,
    DetectResponse,
    HumanizeHistoryOut,
    HumanizeRequest,
    HumanizeResponse,
    TextAnalysisRequest,
)
from app.services import llm
from app.services.activity import log_activity
from app.services.ai_provider import get_ai_provider
from app.services.usage import check_quota, record_usage

router = APIRouter(prefix="/api", tags=["analysis"])

NO_GROQ_DETAIL = (
    "This feature requires a configured LLM (no local fallback by design — a "
    "heuristic result here would be meaningfully worse and could mislead you). "
    "Set GROQ_API_KEY in the backend .env."
)

VALID_INTENSITIES = {"light", "moderate", "deep"}
VALID_TONES = {"professional", "casual", "academic"}


@router.post("/humanize", response_model=HumanizeResponse)
def humanize_text(
    payload: HumanizeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.intensity not in VALID_INTENSITIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"intensity must be one of: {', '.join(sorted(VALID_INTENSITIES))}",
        )
    if payload.tone is not None and payload.tone not in VALID_TONES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"tone must be one of: {', '.join(sorted(VALID_TONES))}",
        )
    if not llm.is_configured():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=NO_GROQ_DETAIL)
    check_quota(db, current_user)

    provider = get_ai_provider()
    try:
        result = provider.humanize(payload.text, intensity=payload.intensity, tone=payload.tone)
    except llm.LLMError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Groq returned a response that couldn't be parsed. Try again.",
        )
    record_usage(db, current_user, result.total_tokens)

    metrics_before = asdict(result.metrics_before)
    metrics_after = asdict(result.metrics_after)
    readability_before = asdict(result.readability_before)
    readability_after = asdict(result.readability_after)

    # Sauvegarde automatique dans l'historique, avec les VRAIES metriques
    # (pas des zeros de remplissage) pour qu'un ancien resultat rappele
    # depuis l'historique affiche des chiffres reels, pas trompeurs.
    # Best-effort: si l'ecriture echoue, on renvoie quand meme le resultat
    # a l'utilisateur plutot que de faire echouer toute la requete pour ca.
    try:
        db.add(
            HumanizeHistoryEntry(
                owner_id=current_user.id,
                original_text=result.original_text,
                humanized_text=result.humanized_text,
                score_before=result.score_before,
                score_after=result.score_after,
                intensity=payload.intensity,
                tone=payload.tone,
                metrics_before_json=json.dumps(metrics_before),
                metrics_after_json=json.dumps(metrics_after),
                readability_before_json=json.dumps(readability_before),
                readability_after_json=json.dumps(readability_after),
            )
        )
        db.commit()
    except Exception:
        db.rollback()

    log_activity(db, current_user.id, "ran the Humanizer on a text")

    return HumanizeResponse(
        original_text=result.original_text,
        humanized_text=result.humanized_text,
        score_before=result.score_before,
        score_after=result.score_after,
        metrics_before=metrics_before,
        metrics_after=metrics_after,
        readability_before=readability_before,
        readability_after=readability_after,
        powered_by=result.powered_by,
    )


@router.get("/humanize/history", response_model=list[HumanizeHistoryOut])
def list_humanize_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(HumanizeHistoryEntry)
        .filter(HumanizeHistoryEntry.owner_id == current_user.id)
        .order_by(HumanizeHistoryEntry.created_at.desc())
        .limit(50)
        .all()
    )


@router.delete("/humanize/history/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_humanize_history_entry(
    entry_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(HumanizeHistoryEntry)
        .filter(HumanizeHistoryEntry.id == entry_id, HumanizeHistoryEntry.owner_id == current_user.id)
        .first()
    )
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="History entry not found")
    db.delete(entry)
    db.commit()


@router.post("/detect", response_model=DetectResponse)
def detect_text(
    payload: TextAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not llm.is_configured():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=NO_GROQ_DETAIL)
    check_quota(db, current_user)

    provider = get_ai_provider()
    try:
        result = provider.detect(payload.text)
    except llm.LLMError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Groq returned a response that couldn't be parsed. Try again.",
        )
    record_usage(db, current_user, result.total_tokens)

    flags = [{"text": f.text, "severity": f.severity} for f in result.flags]
    metrics = asdict(result.metrics)

    # Sauvegarde automatique dans l'historique, best-effort — une erreur
    # d'ecriture ne doit pas faire echouer la requete pour l'utilisateur.
    try:
        db.add(
            DetectHistoryEntry(
                owner_id=current_user.id,
                text=payload.text,
                human_score=result.human_score,
                ai_probability=result.ai_probability,
                flags_json=json.dumps(flags),
                metrics_json=json.dumps(metrics),
            )
        )
        db.commit()
    except Exception:
        db.rollback()

    log_activity(db, current_user.id, "ran the AI Detector on a text")

    return DetectResponse(
        human_score=result.human_score,
        ai_probability=result.ai_probability,
        flags=flags,
        metrics=metrics,
        powered_by=result.powered_by,
    )


@router.get("/detect/history", response_model=list[DetectHistoryOut])
def list_detect_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(DetectHistoryEntry)
        .filter(DetectHistoryEntry.owner_id == current_user.id)
        .order_by(DetectHistoryEntry.created_at.desc())
        .limit(50)
        .all()
    )


@router.delete("/detect/history/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_detect_history_entry(
    entry_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    entry = (
        db.query(DetectHistoryEntry)
        .filter(DetectHistoryEntry.id == entry_id, DetectHistoryEntry.owner_id == current_user.id)
        .first()
    )
    if entry is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="History entry not found")
    db.delete(entry)
    db.commit()
