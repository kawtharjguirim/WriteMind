from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.data.templates import TEMPLATES, get_template_or_none
from app.db.database import get_db
from app.db.models import Document, User, UserTemplate
from app.schemas.documents import DocumentDetail
from app.schemas.templates import TemplateGenerateRequest, TemplateOut, UserTemplateCreate, UserTemplateOut
from app.services import llm
from app.services.activity import log_activity
from app.services.usage import check_quota, record_usage

router = APIRouter(prefix="/api/templates", tags=["templates"])


GENERATE_SYSTEM_PROMPT = (
    "You are filling in a document template with realistic, specific content. "
    "You will be given the template's HTML structure (with bracketed placeholders "
    "like [date] or [Task]) and a short brief from the user describing what the "
    "document is actually about. Rewrite the template: keep the exact same HTML "
    "structure and headings, but replace every placeholder with realistic, "
    "specific content consistent with the user's brief. Do not add commentary, "
    "do not wrap the output in markdown code fences \u2014 return only the raw HTML, "
    "starting directly with the first tag."
)


def _generate_from_content(template_content: str, context: str, db: Session, user: User) -> str:
    if not llm.is_configured():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "AI generation requires a configured LLM. Set GROQ_API_KEY in the "
                "backend .env to enable it \u2014 without it, you can still use the "
                "template with its blank placeholder structure."
            ),
        )
    check_quota(db, user)
    user_message = f"Brief: {context}\n\nTemplate to fill in:\n{template_content}"
    try:
        llm_result = llm.complete(GENERATE_SYSTEM_PROMPT, user_message, max_tokens=1500)
    except llm.LLMError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))
    record_usage(db, user, llm_result.total_tokens)

    # Un LLM ignore parfois la consigne "pas de balises markdown" — on les
    # retire si elles apparaissent, plutot que de les laisser polluer le HTML.
    cleaned = llm_result.text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]
        if cleaned.endswith("```"):
            cleaned = cleaned.rsplit("```", 1)[0]
    return cleaned.strip()


@router.get("", response_model=list[TemplateOut])
def list_templates():
    return TEMPLATES


@router.post("/{template_id}/use", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED)
def use_template(
    template_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cree un vrai nouveau document, pre-rempli avec le contenu du modele.
    Ce n'est pas un lien mort: cliquer sur un modele produit immediatement
    un document dans /editor, comme si l'utilisateur l'avait tape lui-meme."""
    template = get_template_or_none(template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    doc = Document(
        owner_id=current_user.id,
        title=template["title"],
        content=template["content"],
        status="draft",
        word_count=_word_count(template["content"]),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_activity(db, current_user.id, f'created a document from the "{template["title"]}" template')
    return doc


def _word_count(html: str) -> int:
    import re

    plain_text = re.sub(r"<[^>]+>", " ", html)
    return len(plain_text.split())


@router.get("/my", response_model=list[UserTemplateOut])
def list_my_templates(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(UserTemplate)
        .filter(UserTemplate.owner_id == current_user.id)
        .order_by(UserTemplate.created_at.desc())
        .all()
    )


@router.post("/my", response_model=UserTemplateOut, status_code=status.HTTP_201_CREATED)
def create_my_template(
    payload: UserTemplateCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Sauvegarde le contenu ACTUEL du document (au moment de l'appel) comme
    modele reutilisable. Une copie independante est prise ici: si le
    document original change ensuite, le modele sauvegarde ne change pas."""
    source_doc = (
        db.query(Document)
        .filter(Document.id == payload.document_id, Document.owner_id == current_user.id)
        .first()
    )
    if source_doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source document not found")

    template = UserTemplate(
        owner_id=current_user.id,
        title=payload.title,
        category=payload.category,
        description=payload.description,
        content=source_doc.content,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


@router.delete("/my/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_template(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    template = (
        db.query(UserTemplate)
        .filter(UserTemplate.id == template_id, UserTemplate.owner_id == current_user.id)
        .first()
    )
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")
    db.delete(template)
    db.commit()


@router.post("/my/{template_id}/use", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED)
def use_my_template(
    template_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    template = (
        db.query(UserTemplate)
        .filter(UserTemplate.id == template_id, UserTemplate.owner_id == current_user.id)
        .first()
    )
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    doc = Document(
        owner_id=current_user.id,
        title=template.title,
        content=template.content,
        status="draft",
        word_count=_word_count(template.content),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_activity(db, current_user.id, f'created a document from the "{template.title}" template')
    return doc


@router.post("/{template_id}/generate", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED)
def generate_from_template(
    template_id: str,
    payload: TemplateGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Comme /use, mais au lieu de copier le modele tel quel (avec ses
    [placeholders] vides), demande au LLM de le remplir avec du contenu
    reel base sur le contexte fourni par l'utilisateur. Necessite Groq —
    pas d'equivalent heuristique honnete pour de la generation de contenu."""
    template = get_template_or_none(template_id)
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    generated_content = _generate_from_content(template["content"], payload.context, db, current_user)

    doc = Document(
        owner_id=current_user.id,
        title=template["title"],
        content=generated_content,
        status="draft",
        word_count=_word_count(generated_content),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_activity(db, current_user.id, f'generated a document from the "{template["title"]}" template with AI')
    return doc


@router.post(
    "/my/{template_id}/generate", response_model=DocumentDetail, status_code=status.HTTP_201_CREATED
)
def generate_from_my_template(
    template_id: int,
    payload: TemplateGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    template = (
        db.query(UserTemplate)
        .filter(UserTemplate.id == template_id, UserTemplate.owner_id == current_user.id)
        .first()
    )
    if template is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Template not found")

    generated_content = _generate_from_content(template.content, payload.context, db, current_user)

    doc = Document(
        owner_id=current_user.id,
        title=template.title,
        content=generated_content,
        status="draft",
        word_count=_word_count(generated_content),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    log_activity(db, current_user.id, f'generated a document from the "{template.title}" template with AI')
    return doc
