"""Bibliotheque de blocs pour AI Studio.

Chaque bloc est une fabrique `make_<block>_node(node_id, config, ctx)` qui
renvoie une fonction `(state: dict) -> dict` compatible LangGraph (voir
app/services/workflow_graph.py qui les enregistre comme noeuds du
StateGraph). La fabrique capture `config` (les parametres saisis par
l'utilisateur pour CE noeud dans le canvas React Flow) et `ctx`
(BlockContext: session DB + utilisateur courant) par closure, puisque les
noeuds LangGraph ne recoivent que l'etat en argument.

Chaque fonction met a jour `state["node_outputs"][node_id]` avec un resume
lisible de ce que le noeud a produit — c'est ce que le frontend affiche
noeud par noeud pendant l'execution (voir WorkflowRun.node_outputs)."""

from dataclasses import dataclass

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import KnowledgeChunk, KnowledgeSource, User
from app.services import llm
from app.services.ai_provider import get_ai_provider
from app.services.retrieval import broad_context_chunks, build_llm_answer, keyword_search
from app.services.usage import has_quota, record_usage

settings = get_settings()


class WorkflowBlockError(Exception):
    """Erreur controlee remontee par un bloc (cle API manquante, quota
    depasse, entree invalide...). Distincte d'une exception inattendue:
    app/tasks.py stocke son message tel quel dans WorkflowRun.error plutot
    que de le traiter comme un bug a logger en detail."""


@dataclass
class BlockContext:
    db: Session
    user: User


def _require_llm() -> None:
    if not llm.is_configured():
        raise WorkflowBlockError(
            "This block requires a configured LLM. Set GROQ_API_KEY in the backend .env."
        )


def _spend_tokens(ctx: BlockContext, block_label: str) -> None:
    """A appeler AVANT tout appel LLM couteux dans un bloc — meme logique
    de quota que le reste de l'app (voir app/services/usage.py), mais leve
    une WorkflowBlockError (pas une HTTPException: on est dans un worker
    Celery, pas une requete HTTP)."""
    if not has_quota(ctx.db, ctx.user):
        raise WorkflowBlockError(
            f"Monthly AI token quota reached — the '{block_label}' step can't run until it resets "
            "or you upgrade your plan."
        )


def _record(ctx: BlockContext, total_tokens: int) -> None:
    record_usage(ctx.db, ctx.user, total_tokens)


# --- Blocs ------------------------------------------------------------


def make_start_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        text = config.get("input_text") or state.get("text", "")
        outputs = {**state.get("node_outputs", {}), node_id: "Workflow started."}
        return {"text": text, "original_text": text, "node_outputs": outputs}

    return run


def make_writer_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        _require_llm()
        brief = config.get("brief") or state.get("text", "")
        if not brief.strip():
            raise WorkflowBlockError("AI Writer needs a brief — either from Start or this block's config.")
        _spend_tokens(ctx, "AI Writer")
        system = (
            "You are a skilled writer. Write clear, well-structured content based on the brief below. "
            "Return only the written content, no preamble."
        )
        result = llm.complete(system, brief, max_tokens=1200)
        _record(ctx, result.total_tokens)
        outputs = {**state.get("node_outputs", {}), node_id: result.text[:280]}
        return {"text": result.text, "node_outputs": outputs}

    return run


def make_knowledge_base_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        query = config.get("query") or state.get("text", "")
        rows = (
            ctx.db.query(KnowledgeChunk, KnowledgeSource)
            .join(KnowledgeSource, KnowledgeChunk.source_id == KnowledgeSource.id)
            .filter(KnowledgeSource.owner_id == ctx.user.id)
            .all()
        )
        flat_chunks = [(c.id, s.id, s.filename, c.content) for c, s in rows]
        matches = keyword_search(query, flat_chunks)
        if not matches and flat_chunks:
            matches = broad_context_chunks(flat_chunks)

        citations = [{"source_id": m.source_id, "filename": m.filename, "snippet": m.content[:200]} for m in matches]

        if matches and llm.is_configured() and has_quota(ctx.db, ctx.user):
            result = build_llm_answer(query, matches)
            _record(ctx, result.total_tokens)
            answer = result.text
        elif matches:
            answer = "\n\n".join(f"[{m.filename}] {m.content[:400]}" for m in matches[:4])
        else:
            answer = "No relevant sources found in the knowledge base."

        existing_citations = state.get("citations", [])
        outputs = {**state.get("node_outputs", {}), node_id: answer[:280]}
        return {
            "text": answer,
            "citations": existing_citations + citations,
            "node_outputs": outputs,
        }

    return run


def make_web_search_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        if not settings.web_search_enabled:
            raise WorkflowBlockError(
                "Web Search requires TAVILY_API_KEY to be set in the backend .env — "
                "get a free key at https://tavily.com."
            )
        query = config.get("query") or state.get("text", "")
        try:
            resp = httpx.post(
                "https://api.tavily.com/search",
                json={"api_key": settings.tavily_api_key, "query": query, "max_results": 5},
                timeout=20,
            )
            resp.raise_for_status()
            data = resp.json()
        except httpx.HTTPError as e:
            raise WorkflowBlockError(f"Web Search request failed: {e}") from e

        results = data.get("results", [])
        summary = "\n\n".join(f"[{r.get('title')}]({r.get('url')})\n{r.get('content', '')[:400]}" for r in results)
        outputs = {**state.get("node_outputs", {}), node_id: f"Found {len(results)} results."}
        return {"text": summary or "No web results found.", "node_outputs": outputs}

    return run


def _simple_llm_block(node_id: str, config: dict, ctx: BlockContext, system_prompt: str, label: str, max_tokens=1024):
    def run(state: dict) -> dict:
        _require_llm()
        text = state.get("text", "")
        if not text.strip():
            raise WorkflowBlockError(f"'{label}' has no input text to work with.")
        _spend_tokens(ctx, label)
        result = llm.complete(system_prompt, text, max_tokens=max_tokens)
        _record(ctx, result.total_tokens)
        outputs = {**state.get("node_outputs", {}), node_id: result.text[:280]}
        return {"text": result.text, "node_outputs": outputs}

    return run


def make_summarizer_node(node_id: str, config: dict, ctx: BlockContext):
    length = config.get("length", "a short paragraph")
    system = f"Summarize the following text into {length}. Return only the summary, no preamble."
    return _simple_llm_block(node_id, config, ctx, system, "Summarizer", max_tokens=600)


def make_rewriter_node(node_id: str, config: dict, ctx: BlockContext):
    system = (
        "Rewrite the following text to improve clarity, flow, and word choice while keeping its "
        "meaning and length roughly the same. Return only the rewritten text."
    )
    return _simple_llm_block(node_id, config, ctx, system, "Rewriter")


def make_humanizer_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        _require_llm()
        text = state.get("text", "")
        if not text.strip():
            raise WorkflowBlockError("Humanizer has no input text to work with.")
        _spend_tokens(ctx, "Humanizer")
        provider = get_ai_provider()
        result = provider.humanize(
            text, intensity=config.get("intensity", "moderate"), tone=config.get("tone")
        )
        _record(ctx, result.total_tokens)
        outputs = {**state.get("node_outputs", {}), node_id: result.humanized_text[:280]}
        return {"text": result.humanized_text, "node_outputs": outputs}

    return run


def make_translator_node(node_id: str, config: dict, ctx: BlockContext):
    target = config.get("target_language", "French")
    system = (
        f"Translate the following text into {target}. Preserve tone and meaning. "
        "Return only the translated text, no preamble."
    )
    return _simple_llm_block(node_id, config, ctx, system, "Translator")


def make_style_adapter_node(node_id: str, config: dict, ctx: BlockContext):
    style = config.get("style_description", "clear, professional, and concise")
    system = (
        f"Rewrite the following text to match this writing style: {style}. "
        "Keep the meaning intact. Return only the rewritten text."
    )
    return _simple_llm_block(node_id, config, ctx, system, "Style Adapter")


def make_reviewer_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        _require_llm()
        text = state.get("text", "")
        if not text.strip():
            raise WorkflowBlockError("Reviewer has no input text to work with.")
        _spend_tokens(ctx, "Reviewer")
        system = (
            "Review the following text for clarity, correctness, and quality. Return 2-4 short "
            "bullet points of feedback. Do not rewrite the text."
        )
        result = llm.complete(system, text, max_tokens=400)
        _record(ctx, result.total_tokens)
        outputs = {**state.get("node_outputs", {}), node_id: result.text[:280]}
        return {"review_notes": result.text, "node_outputs": outputs}

    return run


def make_citation_generator_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        citations = state.get("citations", [])
        text = state.get("text", "")
        if not citations:
            outputs = {**state.get("node_outputs", {}), node_id: "No sources to cite yet."}
            return {"node_outputs": outputs}

        seen = set()
        lines = []
        for c in citations:
            if c["filename"] in seen:
                continue
            seen.add(c["filename"])
            lines.append(f"- {c['filename']}")
        references = "References:\n" + "\n".join(lines)
        combined = f"{text}\n\n{references}"
        outputs = {**state.get("node_outputs", {}), node_id: f"Added {len(seen)} reference(s)."}
        return {"text": combined, "node_outputs": outputs}

    return run


def make_export_node(node_id: str, config: dict, ctx: BlockContext):
    def run(state: dict) -> dict:
        fmt = config.get("format", "markdown")
        outputs = {**state.get("node_outputs", {}), node_id: f"Exported as {fmt}."}
        return {"export": {"format": fmt, "content": state.get("text", "")}, "node_outputs": outputs}

    return run


BLOCK_FACTORIES = {
    "start": make_start_node,
    "writer": make_writer_node,
    "knowledge_base": make_knowledge_base_node,
    "web_search": make_web_search_node,
    "summarizer": make_summarizer_node,
    "rewriter": make_rewriter_node,
    "humanizer": make_humanizer_node,
    "translator": make_translator_node,
    "style_adapter": make_style_adapter_node,
    "reviewer": make_reviewer_node,
    "citation_generator": make_citation_generator_node,
    "export": make_export_node,
}
