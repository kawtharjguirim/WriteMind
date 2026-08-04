"""Taches Celery. Une seule pour l'instant: executer un WorkflowRun AI
Studio en arriere-plan (voir app/celery_app.py pour comment lancer le
worker qui les consomme)."""

import json
from datetime import datetime, timezone

from app.celery_app import celery_app
from app.db.database import SessionLocal
from app.db.models import User, WorkflowRun
from app.services.workflow_blocks import BlockContext, WorkflowBlockError
from app.services.workflow_graph import WorkflowGraphError, run_workflow


@celery_app.task(name="app.tasks.run_workflow_task")
def run_workflow_task(run_id: int) -> None:
    db = SessionLocal()
    try:
        run = db.query(WorkflowRun).filter(WorkflowRun.id == run_id).first()
        if run is None:
            return

        user = db.query(User).filter(User.id == run.owner_id).first()
        if user is None:
            run.status = "failed"
            run.error = "Owner account no longer exists."
            run.completed_at = datetime.now(timezone.utc)
            db.commit()
            return

        run.status = "running"
        db.commit()

        workflow = run.workflow
        ctx = BlockContext(db=db, user=user)

        try:
            result_state = run_workflow(
                workflow.nodes, workflow.edges, ctx, initial_text=run.input.get("text", "")
            )
        except (WorkflowGraphError, WorkflowBlockError) as e:
            run.status = "failed"
            run.error = str(e)
            run.completed_at = datetime.now(timezone.utc)
            db.commit()
            return

        run.status = "completed"
        run.node_outputs_json = json.dumps(result_state.get("node_outputs", {}))
        run.final_output = result_state.get("text", "")
        run.completed_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()
