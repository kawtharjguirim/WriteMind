from datetime import datetime
from typing import Literal

from pydantic import BaseModel

BlockType = Literal[
    "start",
    "writer",
    "knowledge_base",
    "web_search",
    "summarizer",
    "rewriter",
    "humanizer",
    "translator",
    "style_adapter",
    "reviewer",
    "citation_generator",
    "export",
]

RunStatus = Literal["queued", "running", "completed", "failed"]


class WorkflowNodeIn(BaseModel):
    id: str
    type: str | None = None  # type React Flow (visuel) — non interprete par le backend
    position: dict | None = None  # {x, y} — stocke tel quel, uniquement pour le rendu
    data: dict  # doit contenir au moins {"blockType": BlockType, "config": {...}}


class WorkflowEdgeIn(BaseModel):
    id: str
    source: str
    target: str


class WorkflowCreate(BaseModel):
    name: str
    description: str = ""
    nodes: list[WorkflowNodeIn] = []
    edges: list[WorkflowEdgeIn] = []


class WorkflowUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    nodes: list[WorkflowNodeIn] | None = None
    edges: list[WorkflowEdgeIn] | None = None


class WorkflowOut(BaseModel):
    id: int
    name: str
    description: str
    nodes: list[dict]
    edges: list[dict]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WorkflowListItem(BaseModel):
    id: int
    name: str
    description: str
    node_count: int
    updated_at: datetime


class WorkflowRunRequest(BaseModel):
    input_text: str = ""


class WorkflowRunOut(BaseModel):
    id: int
    workflow_id: int
    status: RunStatus
    node_outputs: dict
    final_output: str | None = None
    error: str | None = None
    created_at: datetime
    completed_at: datetime | None = None

    model_config = {"from_attributes": True}


class BlockDescriptor(BaseModel):
    """Decrit un type de bloc pour le palette du frontend: quels champs de
    configuration proposer, avec quel type de champ. Catalogue statique,
    pas de table en base (meme raisonnement que app/data/plans.py)."""

    type: BlockType
    label: str
    description: str
    icon: str  # nom d'icone lucide-react, interprete cote frontend
    config_fields: list[dict]  # [{"key": "target_language", "label": "...", "type": "text"|"select"|"textarea", "options": [...]}]
