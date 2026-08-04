"""Couche IA pour l'humaniseur et le detecteur — uniquement Groq.

Decision produit deliberee: ces deux fonctionnalites n'ont PAS de repli
heuristique. Un vrai LLM comprend le sens et le contexte; une heuristique
par regles (comptage de mots, remplacement de synonymes) donne un
resultat de bien moindre qualite qui peut induire en erreur si on le
presente sans distinction. Plutot que de degrader silencieusement vers
ce resultat plus faible, l'API refuse clairement (voir routes/analysis.py)
si GROQ_API_KEY n'est pas configuree ou si l'appel echoue — meme logique
que app/api/routes/assist.py et la generation de modeles.
"""

import json
import re
from dataclasses import dataclass

from app.services import llm
from app.services.text_metrics import Readability, TextMetrics, compute_metrics, compute_readability


@dataclass
class DetectFlag:
    text: str
    severity: str  # "high" | "medium"


@dataclass
class DetectResult:
    human_score: int
    ai_probability: int
    flags: list[DetectFlag]
    metrics: TextMetrics
    total_tokens: int = 0
    powered_by: str = "groq"


@dataclass
class HumanizeResult:
    original_text: str
    humanized_text: str
    score_before: int
    score_after: int
    metrics_before: TextMetrics
    metrics_after: TextMetrics
    readability_before: Readability
    readability_after: Readability
    total_tokens: int = 0
    powered_by: str = "groq"


def _score_from_metrics(metrics: TextMetrics) -> int:
    if metrics.avg_sentence_length == 0:
        return 50
    weighted = (
        metrics.burstiness * 0.4
        + metrics.vocabulary_richness * 0.3
        + metrics.repetition_score * 0.3
    )
    return max(1, min(99, round(weighted)))


def _parse_json_response(raw: str) -> dict:
    """Le modele respecte generalement la consigne 'reponds en JSON', mais on
    tolere un bloc ```json ... ``` autour, au cas ou."""
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(json)?", "", cleaned).rsplit("```", 1)[0].strip()
    return json.loads(cleaned)


INTENSITY_INSTRUCTIONS = {
    "light": (
        "Make LIGHT changes only: fix the most obviously generic or robotic phrases, "
        "but otherwise preserve the original sentence structure and word choice as "
        "closely as possible. This should read like a light polish, not a rewrite."
    ),
    "moderate": (
        "Rewrite at a MODERATE level: vary sentence length, replace generic filler "
        "phrases, and improve flow — but keep the overall structure recognizable."
    ),
    "deep": (
        "Rewrite THOROUGHLY: restructure sentences, vary vocabulary extensively, and "
        "make the result read as distinctly and naturally human as possible. This can "
        "differ substantially in structure from the original, as long as the meaning "
        "and every factual claim are fully preserved."
    ),
}

TONE_INSTRUCTIONS = {
    "professional": "Use a professional, business-appropriate tone throughout.",
    "casual": "Use a casual, conversational tone throughout.",
    "academic": "Use a formal, academic tone suitable for a research paper.",
}


class LLMAIProvider:
    """Seule implementation: appelle Groq directement. Aucun repli — une
    erreur (llm.LLMError, JSON invalide...) remonte telle quelle a
    l'appelant, qui la transforme en reponse HTTP claire (voir
    routes/analysis.py) plutot que de la masquer avec un resultat
    heuristique de moindre qualite."""

    def humanize(self, text: str, intensity: str = "moderate", tone: str | None = None) -> HumanizeResult:
        metrics_before = compute_metrics(text)
        score_before = _score_from_metrics(metrics_before)
        readability_before = compute_readability(text)

        intensity_instruction = INTENSITY_INSTRUCTIONS.get(intensity, INTENSITY_INSTRUCTIONS["moderate"])
        tone_instruction = TONE_INSTRUCTIONS.get(tone or "", "")

        system = (
            "You rewrite AI-sounding text so it reads as naturally human-written, "
            "while strictly preserving the original meaning and every factual claim. "
            f"{intensity_instruction} "
            f"{tone_instruction} "
            "Respond with ONLY the rewritten text, written once, start to finish — "
            "no preamble, no explanation, no quotation marks, no repeated or "
            "duplicated sentences, no leftover sentence fragments before or after the "
            "rewrite."
        )
        llm_result = llm.complete(system, text)
        humanized = llm_result.text
        if not humanized or not humanized.strip():
            raise llm.LLMError("empty response from model")
        humanized = humanized.strip()

        metrics_after = compute_metrics(humanized)
        readability_after = compute_readability(humanized)
        score_after = _score_from_metrics(metrics_after)

        return HumanizeResult(
            original_text=text,
            humanized_text=humanized,
            score_before=score_before,
            score_after=score_after,
            metrics_before=metrics_before,
            metrics_after=metrics_after,
            readability_before=readability_before,
            readability_after=readability_after,
            total_tokens=llm_result.total_tokens,
        )

    def detect(self, text: str) -> DetectResult:
        metrics = compute_metrics(text)

        system = (
            "You estimate how likely a piece of text is to be AI-generated. "
            "Respond with ONLY a JSON object (no other text, no markdown fences) "
            'shaped exactly like this: {"human_score": <int 0-100>, '
            '"flagged_sentences": [{"text": "<sentence copied verbatim from the input>", '
            '"severity": "high" or "medium"}]}. human_score 100 = clearly '
            "human-written, 0 = clearly AI-generated. Only include sentences that "
            "genuinely read as generic or formulaic; copy them exactly as they "
            "appear in the input so they can be matched back to it."
        )
        llm_result = llm.complete(system, text)
        data = _parse_json_response(llm_result.text)
        human_score = max(0, min(100, int(data["human_score"])))
        flags = [
            DetectFlag(text=f["text"], severity=f.get("severity", "medium"))
            for f in data.get("flagged_sentences", [])
            if isinstance(f.get("text"), str) and f["text"] in text
        ]

        return DetectResult(
            human_score=human_score,
            ai_probability=100 - human_score,
            flags=flags,
            metrics=metrics,
            total_tokens=llm_result.total_tokens,
        )


def get_ai_provider() -> LLMAIProvider:
    return LLMAIProvider()
