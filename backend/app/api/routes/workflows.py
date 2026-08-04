import json

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.data.workflow_blocks_catalog import BLOCKS
from app.db.database import get_db
from app.db.models import User, WorkflowDefinition, WorkflowRun
from app.schemas.workflows import (
    BlockDescriptor,
    WorkflowCreate,
    WorkflowListItem,
    WorkflowOut,
    WorkflowRunOut,
    WorkflowRunRequest,
    WorkflowUpdate,
)

router = APIRouter(prefix="/api/workflows", tags=["workflows"])
settings = get_settings()


def _get_owned_workflow_or_404(db: Session, workflow_id: int, user: User) -> WorkflowDefinition:
    workflow = (
        db.query(WorkflowDefinition)
        .filter(WorkflowDefinition.id == workflow_id, WorkflowDefinition.owner_id == user.id)
        .first()
    )
    if workflow is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow not found")
    return workflow


@router.get("/blocks", response_model=list[BlockDescriptor])
def list_blocks():
    return BLOCKS


@router.get("/enabled")
def workflows_enabled():
    """Le frontend appelle ceci pour savoir s'il doit afficher un
    avertissement 'Redis non configure' plutot que de laisser les runs
    rester bloques en 'queued' sans explication."""
    return {"enabled": settings.workflows_enabled, "web_search_enabled": settings.web_search_enabled}


@router.get("", response_model=list[WorkflowListItem])
def list_workflows(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    workflows = (
        db.query(WorkflowDefinition)
        .filter(WorkflowDefinition.owner_id == current_user.id)
        .order_by(WorkflowDefinition.updated_at.desc())
        .all()
    )
    return [
        WorkflowListItem(
            id=w.id,
            name=w.name,
            description=w.description,
            node_count=len(w.nodes),
            updated_at=w.updated_at,
        )
        for w in workflows
    ]


@router.post("", response_model=WorkflowOut, status_code=status.HTTP_201_CREATED)
def create_workflow(
    payload: WorkflowCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workflow = WorkflowDefinition(
        owner_id=current_user.id,
        name=payload.name,
        description=payload.description,
        nodes_json=json.dumps([n.model_dump() for n in payload.nodes]),
        edges_json=json.dumps([e.model_dump() for e in payload.edges]),
    )
    db.add(workflow)
    db.commit()
    db.refresh(workflow)
    return workflow


@router.get("/{workflow_id}", response_model=WorkflowOut)
def get_workflow(workflow_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_owned_workflow_or_404(db, workflow_id, current_user)


@router.patch("/{workflow_id}", response_model=WorkflowOut)
def update_workflow(
    workflow_id: int,
    payload: WorkflowUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workflow = _get_owned_workflow_or_404(db, workflow_id, current_user)
    if payload.name is not None:
        workflow.name = payload.name
    if payload.description is not None:
        workflow.description = payload.description
    if payload.nodes is not None:
        workflow.nodes_json = json.dumps([n.model_dump() for n in payload.nodes])
    if payload.edges is not None:
        workflow.edges_json = json.dumps([e.model_dump() for e in payload.edges])
    db.commit()
    db.refresh(workflow)
    return workflow


@router.delete("/{workflow_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workflow(workflow_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    workflow = _get_owned_workflow_or_404(db, workflow_id, current_user)
    db.delete(workflow)
    db.commit()


@router.post("/{workflow_id}/run", response_model=WorkflowRunOut, status_code=status.HTTP_201_CREATED)
def run_workflow_endpoint(
    workflow_id: int,
    payload: WorkflowRunRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    workflow = _get_owned_workflow_or_404(db, workflow_id, current_user)

    run = WorkflowRun(
        workflow_id=workflow.id,
        owner_id=current_user.id,
        status="queued",
        input_json=json.dumps({"text": payload.input_text}),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    # Import tardif: evite de charger Celery (et donc d'exiger une config
    # Redis valide) au demarrage de l'API si AI Studio n'est pas utilise.
    from app.tasks import run_workflow_task

    try:
        task = run_workflow_task.delay(run.id)
        run.celery_task_id = task.id
    except Exception as e:  # noqa: BLE001 — le plus souvent kombu.exceptions.OperationalError si Redis est injoignable
        run.status = "failed"
        run.error = f"Couldn't reach the task queue (is Redis running?): {e}"
    db.commit()
    db.refresh(run)

    return WorkflowRunOut(
        id=run.id,
        workflow_id=run.workflow_id,
        status=run.status,
        node_outputs=run.node_outputs,
        final_output=run.final_output,
        error=run.error,
        created_at=run.created_at,
        completed_at=run.completed_at,
    )


@router.get("/{workflow_id}/runs", response_model=list[WorkflowRunOut])
def list_workflow_runs(
    workflow_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    _get_owned_workflow_or_404(db, workflow_id, current_user)
    runs = (
        db.query(WorkflowRun)
        .filter(WorkflowRun.workflow_id == workflow_id, WorkflowRun.owner_id == current_user.id)
        .order_by(WorkflowRun.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        WorkflowRunOut(
            id=r.id,
            workflow_id=r.workflow_id,
            status=r.status,
            node_outputs=r.node_outputs,
            final_output=r.final_output,
            error=r.error,
            created_at=r.created_at,
            completed_at=r.completed_at,
        )
        for r in runs
    ]


@router.get("/runs/{run_id}", response_model=WorkflowRunOut)
def get_run(run_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = db.query(WorkflowRun).filter(WorkflowRun.id == run_id, WorkflowRun.owner_id == current_user.id).first()
    if run is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Run not found")
    return WorkflowRunOut(
        id=run.id,
        workflow_id=run.workflow_id,
        status=run.status,
        node_outputs=run.node_outputs,
        final_output=run.final_output,
        error=run.error,
        created_at=run.created_at,
        completed_at=run.completed_at,
    )
