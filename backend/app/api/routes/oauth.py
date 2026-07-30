import secrets

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.database import get_db
from app.db.models import User
from app.services.oauth import OAuthError, OAuthProfile, get_oauth_provider

router = APIRouter(prefix="/api/auth/oauth", tags=["oauth"])
settings = get_settings()

STATE_COOKIE_NAME = "oauth_state"


@router.get("/providers")
def list_enabled_providers():
    return {
        "google": settings.google_oauth_enabled,
        "github": settings.github_oauth_enabled,
    }


def _find_or_create_user(db: Session, profile: OAuthProfile) -> User:
    # 1. Deja lie a ce compte OAuth exact -> on le renvoie tel quel.
    user = (
        db.query(User)
        .filter(User.oauth_provider == profile.provider, User.oauth_id == profile.provider_user_id)
        .first()
    )
    if user:
        return user

    # 2. Meme email qu'un compte existant (cree par mot de passe ou un autre
    #    provider) -> on lie ce provider au compte au lieu de dupliquer.
    user = db.query(User).filter(User.email == profile.email).first()
    if user:
        user.oauth_provider = user.oauth_provider or profile.provider
        user.oauth_id = user.oauth_id or profile.provider_user_id
        user.avatar_url = user.avatar_url or profile.avatar_url
        db.commit()
        db.refresh(user)
        return user

    # 3. Nouveau compte, pas de mot de passe local.
    user = User(
        email=profile.email,
        full_name=profile.full_name,
        hashed_password=None,
        plan="free",
        oauth_provider=profile.provider,
        oauth_id=profile.provider_user_id,
        avatar_url=profile.avatar_url,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/{provider_name}/login")
def oauth_login(provider_name: str):
    try:
        provider = get_oauth_provider(provider_name)
    except OAuthError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))

    state = secrets.token_urlsafe(24)
    redirect = RedirectResponse(url=provider.authorize_url(state))
    redirect.set_cookie(
        STATE_COOKIE_NAME,
        state,
        httponly=True,
        max_age=600,
        samesite="lax",
    )
    return redirect


@router.get("/{provider_name}/callback")
async def oauth_callback(
    provider_name: str,
    request: Request,
    code: str = Query(...),
    state: str = Query(...),
    db: Session = Depends(get_db),
):
    expected_state = request.cookies.get(STATE_COOKIE_NAME)
    if not expected_state or expected_state != state:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OAuth state")

    try:
        provider = get_oauth_provider(provider_name)
        access_token = await provider.exchange_code(code)
        profile = await provider.fetch_profile(access_token)
    except OAuthError as e:
        error_redirect = RedirectResponse(
            url=f"{settings.frontend_url}/login?error={secrets.token_urlsafe(4)}"
        )
        error_redirect.delete_cookie(STATE_COOKIE_NAME)
        # On log l'erreur reelle cote serveur plutot que de l'exposer telle quelle
        print(f"OAuth error ({provider_name}): {e}")  # noqa: T201
        return error_redirect

    user = _find_or_create_user(db, profile)
    jwt_token = create_access_token(subject=user.email)

    redirect = RedirectResponse(url=f"{settings.frontend_url}/oauth/callback?token={jwt_token}")
    redirect.delete_cookie(STATE_COOKIE_NAME)
    return redirect
