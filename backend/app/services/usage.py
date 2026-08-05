"""Quota de tokens IA par plan.

Design volontairement simple pour une app SQLite/mono-instance: pas de
tache planifiee (cron/Celery) pour le reset mensuel — a la place, chaque
appel verifie paresseusement si la fenetre de 30 jours est expiree et la
relance a ce moment-la (voir _ensure_fresh_period). Ca suffit tant qu'il
n'y a pas besoin d'un reset a heure fixe pour tout le monde en meme temps."""

from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.data.plans import TOKEN_LIMITS
from app.db.models import User

settings = get_settings()
USAGE_WINDOW_DAYS = 30


def _ensure_fresh_period(user: User) -> None:
    now = datetime.now(timezone.utc)
    reset_at = user.token_usage_reset_at
    if reset_at is not None and reset_at.tzinfo is None:
        reset_at = reset_at.replace(tzinfo=timezone.utc)

    if reset_at is None or now >= reset_at:
        user.ai_tokens_used = 0
        user.token_usage_reset_at = now + timedelta(days=USAGE_WINDOW_DAYS)


def get_limit(plan: str) -> int | None:
    return TOKEN_LIMITS.get(plan, TOKEN_LIMITS["free"])


def has_quota(db: Session, user: User) -> bool:
    """Version non-bloquante de check_quota, pour les endpoints qui ont un
    repli non-IA honnete (ex: /api/knowledge/ask retombe sur une reponse
    extractive) plutot que de faire echouer la requete avec un 402."""
    if settings.dev_bypass_token_quota:
        return True
    _ensure_fresh_period(user)
    db.commit()
    limit = get_limit(user.plan)
    return limit is None or user.ai_tokens_used < limit


def check_quota(db: Session, user: User) -> None:
    """A appeler AVANT un appel IA couteux. Leve 402 si le quota du plan
    est deja atteint — pas d'appel Groq gaspille pour un quota deja plein."""
    if settings.dev_bypass_token_quota:
        return
    _ensure_fresh_period(user)
    db.commit()

    limit = get_limit(user.plan)
    if limit is not None and user.ai_tokens_used >= limit:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=(
                f"Monthly AI token quota reached for the {user.plan} plan "
                f"({limit:,} tokens). Upgrade your plan or wait for the next cycle."
            ),
        )


def record_usage(db: Session, user: User, tokens: int) -> None:
    """A appeler APRES un appel IA reussi, avec le total_tokens renvoye par
    Groq (voir app/services/llm.py: LLMResult.total_tokens). Compte toujours
    les tokens meme avec dev_bypass_token_quota actif, pour que la jauge sur
    /billing reste realiste pendant les tests."""
    if tokens <= 0:
        return
    _ensure_fresh_period(user)
    user.ai_tokens_used += tokens
    db.commit()