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


@dataclass
class Readability:
    flesch_reading_ease: float  # 0-100, plus haut = plus facile a lire
    grade_level: float  # niveau scolaire US approximatif (ex: 8.0 = 8eme annee)


def _count_syllables(word: str) -> int:
    """Heuristique standard de comptage de syllabes par groupes de voyelles
    (celle utilisee par la plupart des bibliotheques de lisibilite en
    l'absence d'un dictionnaire phonetique complet)."""
    word = word.lower().strip()
    if not word:
        return 0
    vowels = "aeiouy"
    count = 0
    prev_was_vowel = False
    for char in word:
        is_vowel = char in vowels
        if is_vowel and not prev_was_vowel:
            count += 1
        prev_was_vowel = is_vowel
    if word.endswith("e") and count > 1:
        count -= 1
    return max(1, count)


def compute_readability(text: str) -> Readability:
    """Formule de Flesch-Kincaid standard (pas une approximation maison):
    https://en.wikipedia.org/wiki/Flesch%E2%80%93Kincaid_readability_tests
    Reading ease: 206.835 - 1.015*(mots/phrases) - 84.6*(syllabes/mots)
    Grade level:  0.39*(mots/phrases) + 11.8*(syllabes/mots) - 15.59
    """
    sentences = split_sentences(text)
    words = re.findall(r"[a-zA-Z']+", text)

    if not sentences or not words:
        return Readability(flesch_reading_ease=0, grade_level=0)

    total_syllables = sum(_count_syllables(w) for w in words)
    words_per_sentence = len(words) / len(sentences)
    syllables_per_word = total_syllables / len(words)

    ease = 206.835 - 1.015 * words_per_sentence - 84.6 * syllables_per_word
    grade = 0.39 * words_per_sentence + 11.8 * syllables_per_word - 15.59

    return Readability(
        flesch_reading_ease=round(max(0, min(100, ease)), 1),
        grade_level=round(max(0, grade), 1),
    )
