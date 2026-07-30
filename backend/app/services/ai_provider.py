"""Abstraction couche IA pour l'humaniseur et le detecteur.

Deux implementations partagent la meme interface (`humanize` / `detect`):
- `HeuristicAIProvider`: par regles, sans appel a un LLM. Fonctionne sans
  cle API, c'est le comportement par defaut.
- `LLMAIProvider`: appelle Groq (voir app/services/llm.py) pour une
  vraie reecriture / analyse. Actif automatiquement des que
  `GROQ_API_KEY` est renseignee dans .env. Si l'appel echoue pour
  une raison quelconque (cle invalide, quota, reseau...), elle retombe
  silencieusement sur l'heuristique pour cette requete plutot que de
  faire planter l'endpoint.

`get_ai_provider()` en bas de ce fichier choisit automatiquement laquelle
utiliser. Le reste de l'application (routes, schemas, frontend) n'a pas
besoin de changer quand on bascule de l'une a l'autre.
"""

import json
import random
import re
from dataclasses import dataclass

from app.services import llm
from app.services.text_metrics import TextMetrics, compute_metrics, split_sentences

# Phrases generiques et rigides, frequentes dans les textes generes par IA.
# On les remplace par des formulations plus directes pour l'humaniseur, et on
# s'en sert comme signal pour le detecteur.
CLICHE_REPLACEMENTS: dict[str, list[str]] = {
    r"\bleverage\b": ["use", "put to work"],
    r"\bin today's fast-paced world\b": ["these days", "right now"],
    r"\bit is important to note that\b": ["worth noting:", ""],
    r"\bfurthermore\b": ["also", "on top of that"],
    r"\bmoreover\b": ["also", "what's more"],
    r"\bseamless(ly)?\b": ["smooth", "smoothly"],
    r"\brobust\b": ["solid", "dependable"],
    r"\bcutting-edge\b": ["modern", "up to date"],
    r"\brevolutioniz\w*\b": ["change", "reshape"],
    r"\bdelve into\b": ["look at", "dig into"],
    r"\bin conclusion\b": ["so, in short", "bottom line"],
    r"\butilize\b": ["use"],
    r"\bfacilitate\b": ["help", "make it easier to"],
}

CLICHE_PATTERN = re.compile("|".join(CLICHE_REPLACEMENTS.keys()), re.IGNORECASE)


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


@dataclass
class HumanizeResult:
    original_text: str
    humanized_text: str
    score_before: int
    score_after: int
    metrics_before: TextMetrics
    metrics_after: TextMetrics


def _score_from_metrics(metrics: TextMetrics) -> int:
    if metrics.avg_sentence_length == 0:
        return 50
    weighted = (
        metrics.burstiness * 0.4
        + metrics.vocabulary_richness * 0.3
        + metrics.repetition_score * 0.3
    )
    return max(1, min(99, round(weighted)))


class HeuristicAIProvider:
    """Implementation par regles. Voir le docstring du module."""

    def detect(self, text: str) -> DetectResult:
        metrics = compute_metrics(text)
        human_score = _score_from_metrics(metrics)

        flags: list[DetectFlag] = []
        for sentence in split_sentences(text):
            word_len = len(sentence.split())
            has_cliche = bool(CLICHE_PATTERN.search(sentence))
            if word_len > 28 and has_cliche:
                flags.append(DetectFlag(text=sentence, severity="high"))
            elif word_len > 22 or has_cliche:
                flags.append(DetectFlag(text=sentence, severity="medium"))

        return DetectResult(
            human_score=human_score,
            ai_probability=100 - human_score,
            flags=flags,
            metrics=metrics,
        )

    def humanize(self, text: str) -> HumanizeResult:
        metrics_before = compute_metrics(text)
        score_before = _score_from_metrics(metrics_before)

        def replace(match: re.Match) -> str:
            for pattern, options in CLICHE_REPLACEMENTS.items():
                if re.fullmatch(pattern, match.group(0), re.IGNORECASE):
                    choice = random.choice(options)
                    return choice
            return match.group(0)

        humanized = CLICHE_PATTERN.sub(replace, text)
        humanized = re.sub(r"\s{2,}", " ", humanized).strip()
        # Nettoie une eventuelle ponctuation en double laissee par un remplacement vide
        humanized = re.sub(r"\s+([,.;:])", r"\1", humanized)

        metrics_after = compute_metrics(humanized)
        score_after = max(score_before + 8, _score_from_metrics(metrics_after))
        score_after = min(99, score_after)

        return HumanizeResult(
            original_text=text,
            humanized_text=humanized,
            score_before=score_before,
            score_after=score_after,
            metrics_before=metrics_before,
            metrics_after=metrics_after,
        )


def _parse_json_response(raw: str) -> dict:
    """Le modele respecte generalement la consigne 'reponds en JSON', mais on
    tolere un bloc ```json ... ``` autour, au cas ou."""
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(json)?", "", cleaned).rsplit("```", 1)[0].strip()
    return json.loads(cleaned)


class LLMAIProvider:
    """Implementation branchee sur Groq. Retombe sur l'heuristique par
    requete en cas d'echec — voir le docstring du module."""

    def __init__(self):
        self._fallback = HeuristicAIProvider()

    def humanize(self, text: str) -> HumanizeResult:
        metrics_before = compute_metrics(text)
        score_before = _score_from_metrics(metrics_before)

        system = (
            "You rewrite AI-sounding text so it reads as naturally human-written, "
            "while strictly preserving the original meaning and every factual claim. "
            "Vary sentence length, cut generic filler phrases, keep the tone appropriate "
            "to the content. Respond with ONLY the rewritten text — no preamble, no "
            "explanation, no quotation marks around it."
        )
        try:
            humanized = llm.complete(system, text)
            if not humanized:
                raise llm.LLMError("empty response from model")
        except llm.LLMError:
            return self._fallback.humanize(text)

        metrics_after = compute_metrics(humanized)
        score_after = max(score_before + 5, _score_from_metrics(metrics_after))
        score_after = min(99, score_after)

        return HumanizeResult(
            original_text=text,
            humanized_text=humanized,
            score_before=score_before,
            score_after=score_after,
            metrics_before=metrics_before,
            metrics_after=metrics_after,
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
        try:
            raw = llm.complete(system, text)
            data = _parse_json_response(raw)
            human_score = max(0, min(100, int(data["human_score"])))
            flags = [
                DetectFlag(text=f["text"], severity=f.get("severity", "medium"))
                for f in data.get("flagged_sentences", [])
                if isinstance(f.get("text"), str) and f["text"] in text
            ]
        except (llm.LLMError, ValueError, KeyError, TypeError, json.JSONDecodeError):
            return self._fallback.detect(text)

        return DetectResult(
            human_score=human_score,
            ai_probability=100 - human_score,
            flags=flags,
            metrics=metrics,
        )


def get_ai_provider() -> HeuristicAIProvider | LLMAIProvider:
    if llm.is_configured():
        return LLMAIProvider()
    return HeuristicAIProvider()
