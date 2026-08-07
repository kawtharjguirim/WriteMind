from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import KnowledgeChunk, KnowledgeSource, User
from app.schemas.knowledge import AskRequest, AskResponse, Citation, SourceOut, SourceUpdate
from app.services.retrieval import (
    broad_context_chunks,
    build_extractive_answer,
    build_llm_answer,
    chunk_text,
    extract_text,
    get_file_extension,
    keyword_search,
)
from app.services import llm

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 Mo — les PDF/PPTX pesent plus lourd qu'un simple .txt


@router.get("/sources", response_model=list[SourceOut])
def list_sources(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(KnowledgeSource)
        .filter(KnowledgeSource.owner_id == current_user.id)
        .order_by(KnowledgeSource.pinned.desc(), KnowledgeSource.created_at.desc())
        .all()
    )


@router.post("/sources", response_model=SourceOut, status_code=status.HTTP_201_CREATED)
async def upload_source(
    file: UploadFile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File too large (max 20MB)")

    filename = file.filename or "untitled"
    text, extract_status = extract_text(filename, raw_bytes)

    source = KnowledgeSource(
        owner_id=current_user.id,
        filename=filename,
        file_type=get_file_extension(filename) or "unknown",
        size_bytes=len(raw_bytes),
        status=extract_status,
        chunk_count=0,
    )
    db.add(source)
    db.flush()  # recupere source.id avant de creer les chunks

    if extract_status == "indexed":
        chunks = chunk_text(text)
        for i, chunk_content in enumerate(chunks):
            db.add(KnowledgeChunk(source_id=source.id, chunk_index=i, content=chunk_content))
        source.chunk_count = len(chunks)

    db.commit()
    db.refresh(source)
    return source


def _get_owned_source_or_404(db: Session, source_id: int, user: User) -> KnowledgeSource:
    source = (
        db.query(KnowledgeSource)
        .filter(KnowledgeSource.id == source_id, KnowledgeSource.owner_id == user.id)
        .first()
    )
    if source is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found")
    return source


@router.patch("/sources/{source_id}", response_model=SourceOut)
def update_source(
    source_id: int,
    payload: SourceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = _get_owned_source_or_404(db, source_id, current_user)

    if payload.filename is not None:
        source.filename = payload.filename
    if payload.pinned is not None:
        source.pinned = payload.pinned

    db.commit()
    db.refresh(source)
    return source


@router.delete("/sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_source(
    source_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    source = _get_owned_source_or_404(db, source_id, current_user)
    db.delete(source)
    db.commit()


@router.post("/ask", response_model=AskResponse)
def ask_knowledge_base(
    payload: AskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(KnowledgeChunk, KnowledgeSource)
        .join(KnowledgeSource, KnowledgeChunk.source_id == KnowledgeSource.id)
        .filter(KnowledgeSource.owner_id == current_user.id)
        .all()
    )
    flat_chunks = [(c.id, s.id, s.filename, c.content) for c, s in rows]
    pinned_source_ids = {s.id for _, s in rows if s.pinned}

    matches = keyword_search(payload.question, flat_chunks, pinned_source_ids=pinned_source_ids)

    if matches:
        if llm.is_configured():
            try:
                answer = build_llm_answer(payload.question, matches).text
            except llm.LLMError:
                answer = build_extractive_answer(payload.question, matches)
        else:
            answer = build_extractive_answer(payload.question, matches)
    elif llm.is_configured() and flat_chunks:
        # Aucun mot-cle ne matche (ex: question generale comme "de quoi
        # parle ce document ?"). Un LLM peut repondre a partir d'un large
        # extrait meme sans mot-cle exact — sans LLM, on ne peut pas faire
        # mieux que le message honnete ci-dessous.
        broad_matches = broad_context_chunks(flat_chunks)
        try:
            answer = build_llm_answer(payload.question, broad_matches).text
            matches = broad_matches
        except llm.LLMError:
            answer = build_extractive_answer(payload.question, matches)
    else:
        answer = build_extractive_answer(payload.question, matches)

    citations = [
        Citation(source_id=m.source_id, filename=m.filename, snippet=m.content[:120])
        for m in matches
    ]
    return AskResponse(answer=answer, citations=citations)