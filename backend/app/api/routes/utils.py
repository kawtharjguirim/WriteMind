from fastapi import APIRouter, Depends, HTTPException, UploadFile, status

from app.api.deps import get_current_user
from app.db.models import User
from app.schemas.utils import ExtractedTextOut
from app.services.retrieval import extract_text

router = APIRouter(prefix="/api/utils", tags=["utils"])

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 Mo, meme limite que l'upload de la Knowledge Base


@router.post("/extract-text", response_model=ExtractedTextOut)
async def extract_text_from_upload(
    file: UploadFile,
    current_user: User = Depends(get_current_user),
):
    """Extrait le texte brut d'un fichier uploade (.txt/.md/.csv/.pdf/.pptx/.docx),
    sans rien sauvegarder en base — contrairement a l'upload de la Knowledge
    Base, ceci sert juste a remplir un champ de texte ailleurs dans l'app
    (ex: coller le contenu d'un fichier dans l'Humanizer). Reutilise
    exactement la meme extraction (app/services/retrieval.py) que la
    Knowledge Base, deja testee sur PDF/PPTX/DOCX reels."""
    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File too large (max 20MB)"
        )

    filename = file.filename or "untitled"
    text, extract_status = extract_text(filename, raw_bytes)
    return ExtractedTextOut(text=text, status=extract_status)
