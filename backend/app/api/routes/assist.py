from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.db.models import User
from app.schemas.assist import ASSIST_ACTIONS, AssistRequest, AssistResponse
from app.services import llm

router = APIRouter(prefix="/api/assist", tags=["assist"])

# Chaque action a son propre system prompt. "continue" et "expand" ont
# besoin d'un vrai modele de langage — pas d'equivalent heuristique honnete
# pour ces deux-la, donc cet endpoint exige Groq pour toutes les actions
# plutot que d'offrir un repli heuristique inegal selon l'action.
SYSTEM_PROMPTS: dict[str, str] = {
    "continue": (
        "Continue writing the following text in the same voice, tone, and style. "
        "Write only the continuation — do not repeat the original text. "
        "Write 2-4 sentences."
    ),
    "improve": (
        "Improve the clarity, flow, and word choice of the following text while "
        "keeping its meaning and length roughly the same. Return only the "
        "improved text, no preamble."
    ),
    "simplify": (
        "Rewrite the following text in simpler, plainer language, as if explaining "
        "it to someone unfamiliar with the topic. Return only the rewritten text."
    ),
    "shorten": (
        "Shorten the following text to about half its length while keeping the "
        "key points. Return only the shortened text."
    ),
    "expand": (
        "Expand the following text with more detail, examples, or explanation, "
        "roughly doubling its length. Return only the expanded text."
    ),
    "summarize": (
        "Summarize the following text in 2-3 sentences. Return only the summary."
    ),
    "fix_grammar": (
        "Fix any grammar, spelling, and punctuation mistakes in the following "
        "text without otherwise changing its wording or meaning. Return only "
        "the corrected text."
    ),
    "professional_tone": (
        "Rewrite the following text in a professional, business-appropriate tone. "
        "Return only the rewritten text."
    ),
    "casual_tone": (
        "Rewrite the following text in a casual, conversational tone. Return "
        "only the rewritten text."
    ),
    "academic_tone": (
        "Rewrite the following text in a formal, academic tone suitable for a "
        "research paper. Return only the rewritten text."
    ),
}


@router.post("", response_model=AssistResponse)
def assist(
    payload: AssistRequest,
    current_user: User = Depends(get_current_user),
):
    if payload.action not in ASSIST_ACTIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unknown action '{payload.action}'. Must be one of: {', '.join(sorted(ASSIST_ACTIONS))}",
        )

    if payload.action == "translate" and (not payload.target_language or not payload.target_language.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="target_language is required for the 'translate' action.",
        )

    if not llm.is_configured():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "AI assist requires a configured LLM. Set GROQ_API_KEY in the "
                "backend .env to enable it — there's no heuristic fallback for "
                "generative actions like this."
            ),
        )

    if payload.action == "translate":
        system = (
            f"Translate the following text into {payload.target_language.strip()}. "
            "Preserve the tone and meaning as closely as possible. Return only the "
            "translated text, no preamble, no explanation."
        )
    else:
        system = SYSTEM_PROMPTS[payload.action]

    try:
        result = llm.complete(system, payload.text, max_tokens=1024)
    except llm.LLMError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))

    return AssistResponse(result=result.text)