"""Journal d'activite affiche sur le Dashboard ("Recent activity").

Design volontairement best-effort, sur le meme modele que les sauvegardes
d'historique dans analysis.py: log_activity ne doit JAMAIS faire echouer la
requete appelante si l'ecriture rate — on rollback silencieusement et on
continue. Ce n'est qu'un journal d'affichage, pas une donnee critique."""

from sqlalchemy.orm import Session

from app.db.models import Activity


def log_activity(db: Session, actor_id: int, action: str) -> None:
    """Enregistre une ligne d'activite pour l'utilisateur `actor_id`.

    `action` est affiche cote frontend directement apres le nom de
    l'utilisateur (voir ActivityItem: "<b>{actor_name}</b> {action}") —
    donc `action` doit commencer par un verbe conjugue a la 3e personne
    du singulier, ex: "created a new document", "ran the AI Detector"."""
    try:
        db.add(Activity(actor_id=actor_id, action=action))
        db.commit()
    except Exception:
        db.rollback()
