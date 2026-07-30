"""Statistiques de texte utilisees par le detecteur et l'humaniseur.

Ce sont des heuristiques simples (pas de modele de langage). Elles donnent
des signaux raisonnables pour une demo, mais un vrai systeme de detection
IA s'appuierait sur un modele entraine plutot que sur ces seules regles.
"""

import re
import statistics
from dataclasses import dataclass


def split_sentences(text: str) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    return [s for s in sentences if s.strip()]


def word_count(text: str) -> int:
    return len(text.split()) if text.strip() else 0


@dataclass
class TextMetrics:
    burstiness: float  # 0-100, plus haut = plus de variation naturelle entre phrases
    vocabulary_richness: float  # 0-100, mots uniques / mots totaux
    repetition_score: float  # 0-100, plus haut = moins de repetitions
    avg_sentence_length: float


def compute_metrics(text: str) -> TextMetrics:
    sentences = split_sentences(text)
    words = re.findall(r"\b\w+\b", text.lower())

    if not sentences or not words:
        return TextMetrics(0, 0, 0, 0)

    lengths = [len(re.findall(r"\b\w+\b", s)) for s in sentences]
    avg_len = statistics.mean(lengths)

    # Burstiness: on normalise l'ecart-type des longueurs de phrase.
    # Un texte humain varie davantage (phrases courtes et longues melangees).
    stdev = statistics.pstdev(lengths) if len(lengths) > 1 else 0
    burstiness = min(100, (stdev / max(avg_len, 1)) * 140)

    unique_words = set(words)
    vocabulary_richness = min(100, (len(unique_words) / len(words)) * 130)

    # Repetition: penalise les mots (hors mots courants) qui reviennent trop souvent.
    stopwords = {
        "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with",
        "is", "are", "was", "were", "this", "that", "it", "as", "by", "at",
    }
    significant = [w for w in words if w not in stopwords and len(w) > 3]
    if significant:
        counts: dict[str, int] = {}
        for w in significant:
            counts[w] = counts.get(w, 0) + 1
        max_repeat = max(counts.values())
        repetition_score = max(0, 100 - (max_repeat / len(significant)) * 400)
    else:
        repetition_score = 100

    return TextMetrics(
        burstiness=round(burstiness, 1),
        vocabulary_richness=round(vocabulary_richness, 1),
        repetition_score=round(repetition_score, 1),
        avg_sentence_length=round(avg_len, 1),
    )
