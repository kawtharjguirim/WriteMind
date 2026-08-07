"""Extraction, decoupage et recherche pour la base de connaissances (RAG).

IMPORTANT — ce qui est reellement implemente ici:
- L'extraction de texte gere les fichiers texte (.txt, .md, .csv), les PDF
  (via pypdf, texte uniquement — un PDF scanne sans couche texte ne
  donnera rien sans OCR), les PowerPoint .pptx (via python-pptx, texte
  des zones de texte de chaque diapositive), et Word .docx (via
  python-docx, paragraphes + tableaux).
- La "recherche" est un score de chevauchement de mots-cles (TF simple),
  PAS une recherche semantique par embeddings. C'est suffisant pour une
  demo qui fonctionne reellement sans dependre d'un modele d'embedding,
  mais un vrai systeme RAG remplacerait `keyword_search` par une recherche
  vectorielle (embeddings + base comme pgvector/Qdrant + reranking).
- La "reponse" du chat est extractive (on renvoie les passages les plus
  pertinents), pas generee par un LLM. Brancher un vrai modele de langage
  ici transformerait ces extraits en une reponse redigee, sans changer les
  routes ni le frontend.
"""

import io
import re
from dataclasses import dataclass

import docx
from pptx import Presentation
from pypdf import PdfReader

CHUNK_SIZE_WORDS = 180
PLAIN_TEXT_EXTENSIONS = {"txt", "md", "csv"}
PDF_EXTENSIONS = {"pdf"}
PPTX_EXTENSIONS = {"pptx"}
DOCX_EXTENSIONS = {"docx"}
SUPPORTED_EXTENSIONS = PLAIN_TEXT_EXTENSIONS | PDF_EXTENSIONS | PPTX_EXTENSIONS | DOCX_EXTENSIONS

STOPWORDS = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with",
    "is", "are", "was", "were", "this", "that", "it", "as", "by", "at",
    "what", "which", "how", "does", "do", "did", "have", "has", "i", "my",
    "me", "you", "your",
}


def get_file_extension(filename: str) -> str:
    return filename.rsplit(".", 1)[-1].lower() if "." in filename else ""


def _extract_plain_text(raw_bytes: bytes) -> str:
    try:
        return raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return raw_bytes.decode("latin-1", errors="ignore")


def _extract_pdf_text(raw_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(raw_bytes))
    pages_text = []
    for page in reader.pages:
        page_text = page.extract_text() or ""
        if page_text.strip():
            pages_text.append(page_text)
    return "\n\n".join(pages_text)


def _extract_pptx_text(raw_bytes: bytes) -> str:
    presentation = Presentation(io.BytesIO(raw_bytes))
    slides_text = []
    for slide in presentation.slides:
        slide_lines = []
        for shape in slide.shapes:
            if shape.has_text_frame and shape.text_frame.text.strip():
                slide_lines.append(shape.text_frame.text.strip())
        if slide_lines:
            slides_text.append("\n".join(slide_lines))
    return "\n\n".join(slides_text)


def _extract_docx_text(raw_bytes: bytes) -> str:
    document = docx.Document(io.BytesIO(raw_bytes))
    parts = []

    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            parts.append(paragraph.text.strip())

    for table in document.tables:
        for row in table.rows:
            cells_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells_text:
                parts.append(" | ".join(cells_text))

    return "\n\n".join(parts)


def extract_text(filename: str, raw_bytes: bytes) -> tuple[str, str]:
    """Renvoie (texte_extrait, status).
    status = 'indexed' (texte trouve), 'empty' (fichier reconnu mais aucun
    texte extrait — ex: PDF scanne sans OCR), ou 'unsupported'."""
    ext = get_file_extension(filename)

    try:
        if ext in PLAIN_TEXT_EXTENSIONS:
            text = _extract_plain_text(raw_bytes)
        elif ext in PDF_EXTENSIONS:
            text = _extract_pdf_text(raw_bytes)
        elif ext in PPTX_EXTENSIONS:
            text = _extract_pptx_text(raw_bytes)
        elif ext in DOCX_EXTENSIONS:
            text = _extract_docx_text(raw_bytes)
        else:
            return "", "unsupported"
    except Exception:
        # Fichier corrompu ou format inattendu (ex: .pdf mal forme)
        return "", "failed"

    if not text.strip():
        return "", "empty"
    return text, "indexed"


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE_WORDS) -> list[str]:
    words = text.split()
    if not words:
        return []
    chunks = []
    for i in range(0, len(words), chunk_size):
        chunk = " ".join(words[i : i + chunk_size]).strip()
        if chunk:
            chunks.append(chunk)
    return chunks


def _tokenize(text: str) -> set[str]:
    words = re.findall(r"\b\w+\b", text.lower())
    return {w for w in words if w not in STOPWORDS and len(w) > 2}


@dataclass
class ScoredChunk:
    chunk_id: int
    source_id: int
    filename: str
    content: str
    score: float


def keyword_search(
    question: str,
    chunks: list[tuple[int, int, str, str]],
    top_k: int = 4,
    pinned_source_ids: set[int] | None = None,
) -> list[ScoredChunk]:
    """chunks: liste de (chunk_id, source_id, filename, content).
    Retourne les top_k chunks par recouvrement de mots-cles avec la question.
    Les chunks dont la source est epinglee recoivent un leger bonus de score,
    pour que "epingler" une source ait un effet reel sur les reponses, pas
    seulement sur son ordre d'affichage."""
    question_words = _tokenize(question)
    if not question_words:
        return []
    pinned_source_ids = pinned_source_ids or set()

    scored = []
    for chunk_id, source_id, filename, content in chunks:
        content_words = _tokenize(content)
        if not content_words:
            continue
        overlap = question_words & content_words
        if not overlap:
            continue
        score = len(overlap) / len(question_words)
        if source_id in pinned_source_ids:
            score *= 1.25
        scored.append(ScoredChunk(chunk_id, source_id, filename, content, score))

    scored.sort(key=lambda c: c.score, reverse=True)
    return scored[:top_k]


def build_extractive_answer(question: str, matches: list[ScoredChunk]) -> str:
    if not matches:
        return (
            "I couldn't find anything in your knowledge base that matches this question. "
            "Try rephrasing it, or add a source that covers this topic."
        )
    snippets = []
    for m in matches[:3]:
        snippet = m.content.strip()
        if len(snippet) > 280:
            snippet = snippet[:280].rsplit(" ", 1)[0] + "…"
        snippets.append(snippet)
    return " (...) ".join(snippets)


def broad_context_chunks(
    chunks: list[tuple[int, int, str, str]], limit: int = 6
) -> list[ScoredChunk]:
    """Pour les questions generales ("de quoi parle ce document ?") ou aucun
    mot-cle ne matche: on prend simplement les premiers chunks disponibles,
    sans scoring, comme contexte large a donner au LLM. N'a de sens que si
    un LLM est configure (voir routes/knowledge.py) — sans LLM, dumper du
    contenu au hasard ne repondrait pas vraiment a la question."""
    return [
        ScoredChunk(chunk_id=c_id, source_id=s_id, filename=fn, content=content, score=0.0)
        for c_id, s_id, fn, content in chunks[:limit]
    ]


def build_llm_answer(question: str, matches: list[ScoredChunk]) -> "llm.LLMResult":
    """Utilise le LLM configure (Groq) pour rediger une vraie reponse a partir des passages
    retrouves. Leve llm.LLMError si la cle n'est pas configuree ou si
    l'appel echoue — l'appelant (routes/knowledge.py) retombe alors sur
    `build_extractive_answer`. Renvoie l'objet LLMResult complet (texte +
    tokens consommes) pour que l'appelant puisse suivre le quota."""
    from app.services import llm  # import tardif pour eviter un cycle au chargement du module

    if not matches:
        return llm.LLMResult(text=build_extractive_answer(question, matches), total_tokens=0)

    context = "\n\n---\n\n".join(
        f"[Source: {m.filename}]\n{m.content}" for m in matches
    )
    system = (
        "You answer the user's question using ONLY the provided source excerpts. "
        "Write a clear, direct answer in your own words. If the excerpts don't "
        "actually answer the question, say so honestly instead of guessing. "
        "Do not invent facts that aren't in the excerpts. "
        "Always answer in English, even if the question or the source excerpts "
        "are written in another language."
    )
    user_message = f"Question: {question}\n\nSource excerpts:\n\n{context}"
    return llm.complete(system, user_message, max_tokens=600)