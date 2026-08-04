import json
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str | None] = mapped_column(String(255), nullable=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    plan: Mapped[str] = mapped_column(String(50), default="free")
    oauth_provider: Mapped[str | None] = mapped_column(String(50), nullable=True)  # "google" | "github" | None
    oauth_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # --- Facturation Stripe -------------------------------------------------
    # Rempli au premier passage par checkout-session ; reste stable ensuite,
    # sert a retrouver l'utilisateur depuis les evenements webhook.
    stripe_customer_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    stripe_subscription_id: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    # "month" | "year" | None (None tant qu'il n'y a jamais eu d'abonnement)
    billing_interval: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Reflete field-a-field le statut Stripe: trialing | active | past_due |
    # canceled | incomplete... None pour un compte qui n'a jamais souscrit.
    subscription_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    current_period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancel_at_period_end: Mapped[bool] = mapped_column(default=False)
    # --- Quota de tokens IA ------------------------------------------------
    # Compteur cumule (Humanizer + Detector + assist editeur + generation de
    # modeles + Q&A base de connaissances) depuis token_usage_reset_at.
    # Remis a zero automatiquement tous les 30 jours par app/services/usage.py
    # (pas de tache planifiee necessaire: le reset se fait paresseusement au
    # prochain appel IA une fois la date depassee).
    ai_tokens_used: Mapped[int] = mapped_column(Integer, default=0)
    token_usage_reset_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Seule "preference IA" reellement branchee pour l'instant: la langue
    # par defaut du selecteur de traduction dans l'assistant de l'editeur.
    # Les autres bascules qu'on voit parfois dans des maquettes ("fact-
    # checking continu", "profil de style automatique"...) ne sont pas
    # ajoutees ici car les fonctionnalites sous-jacentes n'existent pas
    # encore — un bouton qui ne changerait rien serait trompeur.
    default_translate_language: Mapped[str] = mapped_column(String(50), default="French")

    documents: Mapped[list["Document"]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    activities: Mapped[list["Activity"]] = relationship(back_populates="actor", cascade="all, delete-orphan")
    knowledge_sources: Mapped[list["KnowledgeSource"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan"
    )


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(50), default="draft")  # draft | published
    word_count: Mapped[int] = mapped_column(Integer, default=0)
    human_score: Mapped[int] = mapped_column(Integer, default=0)  # score humaniseur/detecteur 0-100
    share_token: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    owner: Mapped["User"] = relationship(back_populates="documents")
    comments: Mapped[list["DocumentComment"]] = relationship(
        back_populates="document", cascade="all, delete-orphan"
    )


class Activity(Base):
    """Journal d'activite affiche sur le tableau de bord (equipe / documents)."""

    __tablename__ = "activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    action: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    actor: Mapped["User"] = relationship(back_populates="activities")


class KnowledgeSource(Base):
    """Un fichier importe dans la base de connaissances (PDF, Word, texte...)."""

    __tablename__ = "knowledge_sources"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(50), nullable=False)  # extension: pdf, docx, txt, md...
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(50), default="indexed")  # indexed | unsupported | empty | failed
    chunk_count: Mapped[int] = mapped_column(Integer, default=0)
    pinned: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User"] = relationship(back_populates="knowledge_sources")
    chunks: Mapped[list["KnowledgeChunk"]] = relationship(
        back_populates="source", cascade="all, delete-orphan"
    )


class KnowledgeChunk(Base):
    """Un passage de texte extrait d'une source, utilise pour la recherche/citation."""

    __tablename__ = "knowledge_chunks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("knowledge_sources.id"), nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, default=0)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    source: Mapped["KnowledgeSource"] = relationship(back_populates="chunks")


class DocumentComment(Base):
    """Un commentaire laisse sur un document (annotation simple, pas de citation de texte precise)."""

    __tablename__ = "document_comments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("documents.id"), nullable=False)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    document: Mapped["Document"] = relationship(back_populates="comments")
    author: Mapped["User"] = relationship()


class UserTemplate(Base):
    """Un modele personnalise, sauvegarde par un utilisateur a partir d'un
    document existant, pour etre reutilise plus tard (contrairement au
    catalogue fixe dans app/data/templates.py, celui-ci est propre a
    chaque utilisateur et stocke en base)."""

    __tablename__ = "user_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="Custom")
    description: Mapped[str] = mapped_column(String(500), default="")
    content: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User"] = relationship()


class Team(Base):
    """Un espace de travail partage entre plusieurs utilisateurs.
    Volontairement simple pour l'instant: un utilisateur ne peut appartenir
    qu'a une seule equipe a la fois (pas de multi-organisation)."""

    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    memberships: Mapped[list["TeamMembership"]] = relationship(
        back_populates="team", cascade="all, delete-orphan"
    )


class TeamMembership(Base):
    """L'appartenance d'un utilisateur a une equipe, avec son role."""

    __tablename__ = "team_memberships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id"), nullable=False)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, unique=True)
    role: Mapped[str] = mapped_column(String(50), default="editor")  # owner | editor | viewer
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    team: Mapped["Team"] = relationship(back_populates="memberships")
    user: Mapped["User"] = relationship()


class TeamInvitation(Base):
    """Une invitation en attente, envoyee par email avec un lien unique.
    Existe independamment de l'existence d'un compte pour cet email —
    l'invite peut s'inscrire APRES avoir recu l'invitation."""

    __tablename__ = "team_invitations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id"), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(50), default="editor")
    token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    invited_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    team: Mapped["Team"] = relationship()


class HumanizeHistoryEntry(Base):
    """Une passe d'humanisation sauvegardee, pour pouvoir la revoir ou la
    reutiliser plus tard sans avoir a retaper le texte original."""

    __tablename__ = "humanize_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    original_text: Mapped[str] = mapped_column(Text, nullable=False)
    humanized_text: Mapped[str] = mapped_column(Text, nullable=False)
    score_before: Mapped[int] = mapped_column(Integer, default=0)
    score_after: Mapped[int] = mapped_column(Integer, default=0)
    intensity: Mapped[str] = mapped_column(String(20), default="moderate")
    tone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    metrics_before_json: Mapped[str] = mapped_column(Text, default="{}")
    metrics_after_json: Mapped[str] = mapped_column(Text, default="{}")
    readability_before_json: Mapped[str] = mapped_column(Text, default="{}")
    readability_after_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    @property
    def metrics_before(self) -> dict:
        return json.loads(self.metrics_before_json or "{}")

    @property
    def metrics_after(self) -> dict:
        return json.loads(self.metrics_after_json or "{}")

    @property
    def readability_before(self) -> dict:
        return json.loads(self.readability_before_json or "{}")

    @property
    def readability_after(self) -> dict:
        return json.loads(self.readability_after_json or "{}")


class DetectHistoryEntry(Base):
    """Une analyse de detection sauvegardee, pour pouvoir la revoir plus
    tard sans avoir a retaper le texte original."""

    __tablename__ = "detect_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    human_score: Mapped[int] = mapped_column(Integer, default=0)
    ai_probability: Mapped[int] = mapped_column(Integer, default=0)
    flags_json: Mapped[str] = mapped_column(Text, default="[]")
    metrics_json: Mapped[str] = mapped_column(Text, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    @property
    def flags(self) -> list:
        return json.loads(self.flags_json or "[]")

    @property
    def metrics(self) -> dict:
        return json.loads(self.metrics_json or "{}")


class WorkflowDefinition(Base):
    """Un workflow AI Studio: un graphe de blocs (noeuds) relies par des
    aretes, construit visuellement avec React Flow cote frontend. nodes_json
    et edges_json stockent le format brut React Flow (id, type, position,
    data) — c'est le frontend qui interprete la position/le rendu, le
    backend ne lit que id/type/data pour construire le graphe LangGraph
    d'execution (voir app/services/workflow_graph.py)."""

    __tablename__ = "workflow_definitions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(String(500), default="")
    nodes_json: Mapped[str] = mapped_column(Text, default="[]")
    edges_json: Mapped[str] = mapped_column(Text, default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    runs: Mapped[list["WorkflowRun"]] = relationship(back_populates="workflow", cascade="all, delete-orphan")

    @property
    def nodes(self) -> list:
        return json.loads(self.nodes_json or "[]")

    @property
    def edges(self) -> list:
        return json.loads(self.edges_json or "[]")


class WorkflowRun(Base):
    """Une execution d'un WorkflowDefinition. Le run est cree en statut
    "queued" par la route API (creation quasi-instantanee), puis execute en
    arriere-plan par le worker Celery (voir app/tasks.py) qui met a jour
    status/node_outputs_json/error au fur et a mesure — le polling frontend
    (GET /api/workflows/runs/{id}) lit simplement cette ligne."""

    __tablename__ = "workflow_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    workflow_id: Mapped[int] = mapped_column(ForeignKey("workflow_definitions.id"), nullable=False)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="queued")  # queued|running|completed|failed
    input_json: Mapped[str] = mapped_column(Text, default="{}")
    # Sortie de CHAQUE noeud au fur et a mesure de l'execution, cle = node id.
    # Permet au frontend d'afficher la progression noeud par noeud, pas
    # seulement le resultat final.
    node_outputs_json: Mapped[str] = mapped_column(Text, default="{}")
    final_output: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    celery_task_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    workflow: Mapped["WorkflowDefinition"] = relationship(back_populates="runs")

    @property
    def input(self) -> dict:
        return json.loads(self.input_json or "{}")

    @property
    def node_outputs(self) -> dict:
        return json.loads(self.node_outputs_json or "{}")