"""Traduit un workflow AI Studio (nodes/edges au format React Flow, stockes
tels quels sur WorkflowDefinition) en un graphe LangGraph executable.

Format attendu pour chaque node (voir frontend AI Studio):
    {"id": "n1", "data": {"blockType": "writer", "config": {...}}}
Format attendu pour chaque edge:
    {"id": "e1", "source": "n1", "target": "n2"}

Le noeud dont blockType == "start" est le point d'entree. Tout noeud sans
arete sortante est connecte a END. C'est volontairement permissif (accepte
n'importe quel DAG, pas seulement une chaine lineaire) — les exemples du
produit sont lineaires, mais rien n'empeche des branches plus tard."""

from typing import Any, TypedDict

from langgraph.graph import END, StateGraph

from app.services.workflow_blocks import BLOCK_FACTORIES, BlockContext, WorkflowBlockError


class WorkflowState(TypedDict, total=False):
    text: str
    original_text: str
    citations: list
    review_notes: str
    export: dict
    node_outputs: dict


class WorkflowGraphError(Exception):
    """Erreur de structure du workflow (pas de bloc Start, blockType
    inconnu, graphe vide...) — distincte d'une WorkflowBlockError qui se
    produit PENDANT l'execution d'un noeud."""


def build_graph(nodes: list[dict], edges: list[dict], ctx: BlockContext):
    if not nodes:
        raise WorkflowGraphError("This workflow has no blocks yet.")

    start_nodes = [n for n in nodes if n.get("data", {}).get("blockType") == "start"]
    if not start_nodes:
        raise WorkflowGraphError("Every workflow needs a Start block.")
    entry_id = start_nodes[0]["id"]

    graph = StateGraph(WorkflowState)
    node_ids = {n["id"] for n in nodes}

    for node in nodes:
        node_id = node["id"]
        block_type = node.get("data", {}).get("blockType")
        config = node.get("data", {}).get("config", {}) or {}

        factory = BLOCK_FACTORIES.get(block_type)
        if factory is None:
            raise WorkflowGraphError(f"Unknown block type '{block_type}' on node '{node_id}'.")

        graph.add_node(node_id, factory(node_id, config, ctx))

    graph.set_entry_point(entry_id)

    outgoing: dict[str, list[str]] = {n["id"]: [] for n in nodes}
    for edge in edges:
        source, target = edge.get("source"), edge.get("target")
        if source not in node_ids or target not in node_ids:
            continue
        outgoing[source].append(target)
        graph.add_edge(source, target)

    for node_id, targets in outgoing.items():
        if not targets:
            graph.add_edge(node_id, END)

    return graph.compile()


def run_workflow(nodes: list[dict], edges: list[dict], ctx: BlockContext, initial_text: str = "") -> dict[str, Any]:
    """Construit et execute le graphe de bout en bout. Leve
    WorkflowGraphError (probleme de structure) ou WorkflowBlockError (echec
    pendant l'execution d'un bloc) — l'appelant (app/tasks.py) les
    distingue pour stocker un message d'erreur clair sur le WorkflowRun."""
    app = build_graph(nodes, edges, ctx)
    try:
        return app.invoke({"text": initial_text, "node_outputs": {}})
    except (WorkflowGraphError, WorkflowBlockError):
        raise
    except Exception as e:  # noqa: BLE001 — on veut convertir toute erreur inattendue en message lisible
        raise WorkflowBlockError(f"Workflow execution failed: {e}") from e
