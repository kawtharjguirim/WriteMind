"""Application Celery pour l'execution asynchrone des workflows AI Studio.

Demarrage du worker (processus separe de `uvicorn`):
    celery -A app.celery_app worker --loglevel=info
(sur Windows, ajoute `--pool=solo`: le pool par defaut ne fonctionne pas
correctement sous Windows.)

Necessite un serveur Redis qui tourne (REDIS_URL dans .env, par defaut
redis://localhost:6379/0). Sans worker actif, les runs crees par
POST /api/workflows/{id}/run restent indefiniment en statut "queued" —
voir settings.workflows_enabled qui avertit le frontend si Redis n'est
meme pas configure (n'atteste PAS qu'un worker tourne, juste que l'URL a
ete renseignee)."""

from celery import Celery

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "writemind",
    broker=settings.redis_url,
    backend=settings.redis_url,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    # Un workflow peut enchainer plusieurs appels LLM — evite qu'un run
    # bloque le worker indefiniment en cas de probleme reseau cote Groq/Tavily.
    task_time_limit=300,
    task_soft_time_limit=270,
)

# Charge les taches definies dans app/tasks.py au demarrage du worker.
celery_app.autodiscover_tasks(["app"])
