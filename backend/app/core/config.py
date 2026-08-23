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
    # llama-3.3-70b-versatile et llama-3.1-8b-instant ont ete depreciees par
    # Groq (annonce du 17 juin 2026, arret le 16 aout 2026) — remplacees par
    # openai/gpt-oss-120b (equivalent qualite/taille) et openai/gpt-oss-20b
    # (equivalent rapide/economique). Voir https://console.groq.com/docs/deprecations
    groq_model: str = "openai/gpt-oss-120b"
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

    # --- Stripe --------------------------------------------------------
    # Cles du Dashboard Stripe (mode test tant que tu developpes).
    stripe_secret_key: str = ""
    stripe_publishable_key: str = ""
    # Signature du endpoint webhook (Dashboard > Developers > Webhooks, ou
    # affichee par `stripe listen` en local).
    stripe_webhook_secret: str = ""
    # Un Price ID Stripe par plan payant x cadence. Cree les produits/prix
    # dans le Dashboard Stripe puis colle leurs IDs ici (ex: price_1Nx...).
    stripe_price_pro_monthly: str = ""
    stripe_price_pro_yearly: str = ""
    stripe_price_business_monthly: str = ""
    stripe_price_business_yearly: str = ""
    stripe_price_enterprise_monthly: str = ""
    stripe_price_enterprise_yearly: str = ""
    # Adresse de contact affichee sur le plan Enterprise (pas de Checkout,
    # ce plan se negocie hors Stripe).
    sales_contact_email: str = "sales@writemind.ai"

    # --- AI Studio: Celery + Redis + LangGraph orchestration -----------
    # Broker/backend Redis pour Celery. Le worker (voir app/worker.py) doit
    # tourner comme un processus separe: `celery -A app.celery_app worker
    # --loglevel=info`. Sans Redis qui tourne, /api/workflows/*/run accepte
    # toujours la requete mais le run reste bloque en "queued" — voir
    # workflows_enabled ci-dessous pour l'exposer clairement au frontend.
    redis_url: str = "redis://localhost:6379/0"
    # DEV UNIQUEMENT: si True, ignore le blocage du quota de tokens IA (les
    # 402 "Monthly AI token quota reached") — utile pendant le developpement
    # d'AI Studio pour ne pas devoir reinitialiser ai_tokens_used a la main
    # a chaque test. Les tokens continuent d'etre COMPTES normalement (la
    # jauge sur /billing reste realiste), seul le BLOCAGE est desactive.
    # Ne JAMAIS mettre True en production — ne concerne que ton .env local.
    dev_bypass_token_quota: bool = False
    # Cle Tavily pour le bloc "Web Search". Optionnelle: sans elle, ce bloc
    # renvoie une erreur claire au lieu d'un resultat vide silencieux (meme
    # philosophie que groq_api_key ailleurs dans ce fichier).
    tavily_api_key: str = ""

    @property
    def workflows_enabled(self) -> bool:
        """True des que Redis est configure. N'atteste PAS qu'un worker
        Celery tourne reellement — juste que ce n'est pas l'URL par defaut
        non-configuree. Le frontend l'utilise pour afficher un avertissement
        plutot que de laisser les runs rester bloques sans explication."""
        return bool(self.redis_url)

    @property
    def web_search_enabled(self) -> bool:
        return bool(self.tavily_api_key)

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

    @property
    def stripe_enabled(self) -> bool:
        return bool(self.stripe_secret_key and self.stripe_webhook_secret)


@lru_cache
def get_settings() -> Settings:
    return Settings()