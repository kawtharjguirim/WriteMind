import re
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.database import get_db
from app.db.models import Document, DocumentComment, User
from app.schemas.documents import (
    CommentCreate,
    CommentOut,
    DocumentCreate,
    DocumentDetail,
    DocumentListItem,
    DocumentUpdate,
    ShareOut,
)
from app.services.activity import log_activity

router = APIRouter(prefix="/api/documents", tags=["documents"])


def _get_owned_document_or_404(db: Session, document_id: int, user: User) -> Document:
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.owner_id == user.id)
        .first()
    )
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return doc


def _word_count(html_or_text: str) -> int:
    """Le contenu est du HTML (l'editeur riche cote frontend), pas du texte
    brut — on retire les balises avant de compter les mots."""
    if not html_or_text:
        return 0
    plain = re.sub(r"<[^>]+>", " ", html_or_text)
    return len(plain.split())


@router.get("", response_model=list[DocumentListItem])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Document)
        .filter(Document.owner_id == current_user.id)
        .order_by(Document.updated_at.desc())
        .all()
    )


@router.post("", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED)
def create_document(
    payload: DocumentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = Document(owner_id=current_user.id, title=payload.title, content="", status="draft")
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_activity(db, current_user.id, f'created a new document "{doc.title}"')
    return doc


@router.get("/{document_id}", response_model=DocumentDetail)
def get_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_owned_document_or_404(db, document_id, current_user)


@router.patch("/{document_id}", response_model=DocumentDetail)
def update_document(
    document_id: int,
    payload: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)

    if payload.title is not None:
        doc.title = payload.title
    if payload.content is not None:
        doc.content = payload.content
        doc.word_count = _word_count(payload.content)
    if payload.status is not None:
        doc.status = payload.status

    db.commit()
    db.refresh(doc)
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)
    db.delete(doc)
    db.commit()


@router.get("/{document_id}/comments", response_model=list[CommentOut])
def list_comments(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)
    comments = (
        db.query(DocumentComment)
        .filter(DocumentComment.document_id == doc.id)
        .order_by(DocumentComment.created_at.asc())
        .all()
    )
    return [
        CommentOut(id=c.id, content=c.content, author_name=c.author.full_name, created_at=c.created_at)
        for c in comments
    ]


@router.post("/{document_id}/comments", response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def create_comment(
    document_id: int,
    payload: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)
    comment = DocumentComment(document_id=doc.id, author_id=current_user.id, content=payload.content)
    db.add(comment)
    db.commit()
    db.refresh(comment)
    log_activity(db, current_user.id, f'commented on "{doc.title}"')
    return CommentOut(
        id=comment.id, content=comment.content, author_name=current_user.full_name, created_at=comment.created_at
    )


@router.delete("/{document_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    document_id: int,
    comment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)
    comment = (
        db.query(DocumentComment)
        .filter(DocumentComment.id == comment_id, DocumentComment.document_id == doc.id)
        .first()
    )
    if comment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
    db.delete(comment)
    db.commit()


@router.post("/{document_id}/share", response_model=ShareOut)
def create_share_link(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Genere (ou renvoie, si deja partage) un token public pour ce document.
    N'importe qui avec ce token peut lire le document en lecture seule via
    GET /api/public/documents/{token} — aucune authentification requise pour
    cette route publique, c'est le seul but du token."""
    doc = _get_owned_document_or_404(db, document_id, current_user)
    if not doc.share_token:
        doc.share_token = secrets.token_urlsafe(24)
        db.commit()
        db.refresh(doc)
        log_activity(db, current_user.id, f'shared "{doc.title}"')
    return ShareOut(share_token=doc.share_token)


@router.delete("/{document_id}/share", status_code=status.HTTP_204_NO_CONTENT)
def revoke_share_link(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_owned_document_or_404(db, document_id, current_user)
    doc.share_token = None
    db.commit()
