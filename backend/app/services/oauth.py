"""Flux OAuth2 "Authorization Code" pour Google et GitHub.

Chaque provider expose 3 choses :
- authorize_url(state): l'URL vers laquelle on redirige le navigateur
- exchange_code(code): echange le code contre un access token du provider
- fetch_profile(access_token): recupere email / nom / avatar chez le provider

Aucune session serveur n'est necessaire: le "state" anti-CSRF est stocke
dans un cookie httponly cote navigateur et compare a la valeur renvoyee par
le provider dans le callback (voir app/api/routes/oauth.py).
"""

from dataclasses import dataclass
from urllib.parse import urlencode

import httpx

from app.core.config import get_settings

settings = get_settings()


@dataclass
class OAuthProfile:
    provider: str
    provider_user_id: str
    email: str
    full_name: str
    avatar_url: str | None = None


class OAuthError(Exception):
    pass


class GoogleOAuthProvider:
    name = "google"
    AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
    TOKEN_URL = "https://oauth2.googleapis.com/token"
    USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"

    @property
    def redirect_uri(self) -> str:
        return f"{settings.backend_base_url}/api/auth/oauth/google/callback"

    def authorize_url(self, state: str) -> str:
        params = {
            "client_id": settings.google_client_id,
            "redirect_uri": self.redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "online",
            "prompt": "select_account",
        }
        return f"{self.AUTH_URL}?{urlencode(params)}"

    async def exchange_code(self, code: str) -> str:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                self.TOKEN_URL,
                data={
                    "client_id": settings.google_client_id,
                    "client_secret": settings.google_client_secret,
                    "code": code,
                    "redirect_uri": self.redirect_uri,
                    "grant_type": "authorization_code",
                },
            )
        if resp.status_code != 200:
            raise OAuthError(f"Google token exchange failed: {resp.text}")
        return resp.json()["access_token"]

    async def fetch_profile(self, access_token: str) -> OAuthProfile:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                self.USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"}
            )
        if resp.status_code != 200:
            raise OAuthError(f"Google profile fetch failed: {resp.text}")
        data = resp.json()
        return OAuthProfile(
            provider=self.name,
            provider_user_id=data["sub"],
            email=data["email"],
            full_name=data.get("name") or data["email"].split("@")[0],
            avatar_url=data.get("picture"),
        )


class GitHubOAuthProvider:
    name = "github"
    AUTH_URL = "https://github.com/login/oauth/authorize"
    TOKEN_URL = "https://github.com/login/oauth/access_token"
    USER_URL = "https://api.github.com/user"
    EMAILS_URL = "https://api.github.com/user/emails"

    @property
    def redirect_uri(self) -> str:
        return f"{settings.backend_base_url}/api/auth/oauth/github/callback"

    def authorize_url(self, state: str) -> str:
        params = {
            "client_id": settings.github_client_id,
            "redirect_uri": self.redirect_uri,
            "scope": "read:user user:email",
            "state": state,
        }
        return f"{self.AUTH_URL}?{urlencode(params)}"

    async def exchange_code(self, code: str) -> str:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                self.TOKEN_URL,
                headers={"Accept": "application/json"},
                data={
                    "client_id": settings.github_client_id,
                    "client_secret": settings.github_client_secret,
                    "code": code,
                    "redirect_uri": self.redirect_uri,
                },
            )
        if resp.status_code != 200 or "access_token" not in resp.json():
            raise OAuthError(f"GitHub token exchange failed: {resp.text}")
        return resp.json()["access_token"]

    async def fetch_profile(self, access_token: str) -> OAuthProfile:
        headers = {"Authorization": f"Bearer {access_token}", "Accept": "application/vnd.github+json"}
        async with httpx.AsyncClient(timeout=10) as client:
            user_resp = await client.get(self.USER_URL, headers=headers)
            if user_resp.status_code != 200:
                raise OAuthError(f"GitHub profile fetch failed: {user_resp.text}")
            user_data = user_resp.json()

            email = user_data.get("email")
            if not email:
                # L'email public peut etre vide si l'utilisateur l'a masque:
                # on va chercher son email verifie/primaire via l'endpoint dedie.
                emails_resp = await client.get(self.EMAILS_URL, headers=headers)
                if emails_resp.status_code == 200:
                    emails = emails_resp.json()
                    primary = next((e for e in emails if e.get("primary")), None)
                    email = (primary or {}).get("email") or (emails[0]["email"] if emails else None)

        if not email:
            raise OAuthError("GitHub account has no accessible email address")

        return OAuthProfile(
            provider=self.name,
            provider_user_id=str(user_data["id"]),
            email=email,
            full_name=user_data.get("name") or user_data.get("login") or email.split("@")[0],
            avatar_url=user_data.get("avatar_url"),
        )


PROVIDERS = {
    "google": GoogleOAuthProvider(),
    "github": GitHubOAuthProvider(),
}


def get_oauth_provider(name: str):
    provider = PROVIDERS.get(name)
    if provider is None:
        raise OAuthError(f"Unknown OAuth provider: {name}")
    return provider