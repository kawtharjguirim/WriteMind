# syntax=docker/dockerfile:1
FROM python:3.12-slim AS base

# uv gere l'install des dependances (coherent avec pyproject.toml/uv.lock
# deja utilises en local) — plus rapide et deterministe que pip seul.
COPY --from=ghcr.io/astral-sh/uv:0.5.11 /uv /uvx /usr/local/bin/

WORKDIR /app

# Dependances systeme minimales pour compiler bcrypt/cryptography si besoin
# de wheels sources, et pour que uv puisse cloner/telecharger correctement.
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Couche dependances separee du code source: les rebuilds ulterieurs (juste
# du code modifie, pas de nouvelle dependance) reutilisent le cache Docker
# et sautent la reinstallation.
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project

COPY . .
RUN uv sync --frozen

EXPOSE 8000

# "uv run" resout et active le venv automatiquement, quelle que soit la
# commande — plus fiable qu'un PATH modifie a la main (voir docker-compose.yml,
# service "worker", qui override cette commande avec "uv run celery ...").
CMD ["uv", "run", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
