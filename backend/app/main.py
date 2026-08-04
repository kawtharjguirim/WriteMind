from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import analysis, analytics, assist, auth, billing, dashboard, documents, knowledge, oauth, public, team, templates, utils, workflows
from app.core.config import get_settings
from app.db.database import Base, engine

settings = get_settings()

# Cree les tables au demarrage. Pour un vrai projet, remplace par des migrations Alembic.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="WriteMind AI API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(oauth.router)
app.include_router(billing.router)
app.include_router(dashboard.router)
app.include_router(documents.router)
app.include_router(analysis.router)
app.include_router(knowledge.router)
app.include_router(analytics.router)
app.include_router(assist.router)
app.include_router(public.router)
app.include_router(templates.router)
app.include_router(team.router)
app.include_router(utils.router)
app.include_router(workflows.router)


@app.get("/api/health", tags=["health"])
def health_check():
    return {"status": "ok"}
