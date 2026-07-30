from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import Document
from app.schemas.documents import PublicDocumentOut

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/documents/{share_token}", response_model=PublicDocumentOut)
def get_shared_document(share_token: str, db: Session = Depends(get_db)):
    """Aucune authentification: quiconque possede le token peut lire le
    document (titre + contenu, en lecture seule). Le token est un secret
    genere aleatoirement (voir POST /api/documents/{id}/share) — pas
    devinable, mais pas non plus protege par mot de passe si le lien fuite."""
    doc = db.query(Document).filter(Document.share_token == share_token).first()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared document not found")
    return doc
