from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration centrale de l'API, lue depuis les variables d'environnement / .env"""

    database_url: str = "sqlite:///./writemind.db"
    secret_key: str = "change-me-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24  # 24h par defaut

    cors_origins: str = "http://localhost:3000"

    # URL publique de CE backend (sert a construire les callback URLs OAuth)
    backend_base_url: str = "http://localhost:8000"
    # URL du frontend vers laquelle on redirige une fois l'OAuth termine
    frontend_url: str = "http://localhost:3000"

    google_client_id: str = ""
    google_client_secret: str = ""

    github_client_id: str = ""
    github_client_secret: str = ""

    # Cle API Groq. Laisse vide pour rester sur les heuristiques locales
    # (voir app/services/ai_provider.py et app/services/llm.py).
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    # Optionnel: un modele "raisonnement" (ex: qwen/qwen3-32b) pour les taches
    # qui en beneficieraient (ex: detect()). Pas encore utilise ailleurs dans
    # le code — declare ici pour que .env puisse le contenir sans faire
    # planter l'app; a brancher dans ai_provider.py si tu veux vraiment
    # differencier le modele utilise par humanize() vs detect().
    groq_model_reasoning: str = ""

    # SMTP pour l'envoi reel d'emails d'invitation d'equipe. Laisse smtp_host
    # vide pour desactiver: l'invitation echoue alors avec un message clair
    # au lieu de pretendre avoir envoye un email qui ne part pas.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "WriteMind AI"
    smtp_use_tls: bool = True

    # extra="ignore": une variable presente dans .env mais pas declaree
    # ci-dessus est simplement ignoree au lieu de faire planter l'app au
    # demarrage. Utile si tu ajoutes des variables experimentales sans
    # avoir encore mis a jour ce fichier.
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)

    @property
    def github_oauth_enabled(self) -> bool:
        return bool(self.github_client_id and self.github_client_secret)

    @property
    def llm_enabled(self) -> bool:
        return bool(self.groq_api_key)

    @property
    def email_enabled(self) -> bool:
        return bool(self.smtp_host and self.smtp_from_email)


@lru_cache
def get_settings() -> Settings:
    return Settings()
