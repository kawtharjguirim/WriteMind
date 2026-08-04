"""Wrapper fin autour de l'API Groq.

Reste entierement optionnel: si `GROQ_API_KEY` n'est pas renseignee dans
.env, `is_configured()` renvoie False et chaque module qui en depend (voir
app/services/ai_provider.py et app/api/routes/knowledge.py) retombe sur
son heuristique locale. Rien ne casse si la cle n'est pas fournie — c'est
le seul fichier a toucher pour changer de fournisseur LLM (Groq ici, mais
la meme forme marcherait avec Anthropic/OpenAI en changeant juste le
client et l'appel ci-dessous).
"""

from dataclasses import dataclass
from functools import lru_cache

import groq

from app.core.config import get_settings

settings = get_settings()


def is_configured() -> bool:
    return settings.llm_enabled


@lru_cache
def _get_client() -> groq.Groq | None:
    if not settings.groq_api_key:
        return None
    return groq.Groq(api_key=settings.groq_api_key)


class LLMError(Exception):
    pass


@dataclass
class LLMResult:
    text: str
    total_tokens: int  # 0 si le fournisseur ne renvoie pas ce champ (ne doit pas arriver avec Groq)


def complete(system: str, user_message: str, max_tokens: int = 1024) -> LLMResult:
    """Appelle Groq avec un system prompt + un message utilisateur.
    Leve LLMError si la cle n'est pas configuree ou si l'appel echoue —
    l'appelant est responsable de retomber sur l'heuristique locale.

    Renvoie le texte ET le nombre de tokens consommes (prompt + completion),
    utilise par app/services/usage.py pour appliquer les quotas par plan."""
    client = _get_client()
    if client is None:
        raise LLMError("GROQ_API_KEY is not configured")

    try:
        response = client.chat.completions.create(
            model=settings.groq_model,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_message},
            ],
        )
    except groq.APIError as e:
        raise LLMError(f"Groq API call failed: {e}") from e

    choice = response.choices[0] if response.choices else None
    text = choice.message.content if choice and choice.message else ""
    total_tokens = response.usage.total_tokens if response.usage else 0
    return LLMResult(text=(text or "").strip(), total_tokens=total_tokens)
