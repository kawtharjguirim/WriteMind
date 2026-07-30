from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.database import get_db
from app.db.models import Activity, Document, User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _seed_demo_data(db: Session, user: User) -> None:
    """Cree quelques documents et activites de demo pour que le tableau de bord
    ne soit pas vide juste apres l'inscription. A retirer en production."""
    now = datetime.now(timezone.utc)
    demo_documents = [
        Document(
            owner_id=user.id,
            title="Q3 Market Report",
            content="Sector growth beat forecasts by 12% in the third quarter, driven by the "
            "adoption of remote collaboration tools and expansion into new markets.",
            status="published",
            word_count=1284,
            human_score=97,
            updated_at=now - timedelta(minutes=12),
        ),
        Document(
            owner_id=user.id,
            title="Proposal — Client Atlas",
            content="Draft proposal outlining the scope, timeline, and pricing for the Atlas engagement.",
            status="draft",
            word_count=640,
            human_score=0,
            updated_at=now - timedelta(days=1),
        ),
        Document(
            owner_id=user.id,
            title="Thesis — AI Ethics",
            content="Three angles: model transparency, bias in training data, and accountability "
            "when an automated decision goes wrong.",
            status="draft",
            word_count=9800,
            human_score=0,
            updated_at=now - timedelta(days=2),
        ),
    ]
    db.add_all(demo_documents)

    demo_activities = [
        Activity(actor_id=user.id, action="created the document \u201cQ3 Market Report\u201d"),
        Activity(actor_id=user.id, action="ran the Fact-Checking agent on \u201cProposal Atlas\u201d"),
    ]
    db.add_all(demo_activities)
    db.commit()


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    user = User(
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        plan="free",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    _seed_demo_data(db, user)

    token = create_access_token(subject=user.email)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    token = create_access_token(subject=user.email)
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
