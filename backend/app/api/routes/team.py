import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.database import get_db
from app.db.models import Document, Team, TeamInvitation, TeamMembership, User
from app.schemas.team import (
    InvitationPreviewOut,
    InviteSentOut,
    PendingInvitationOut,
    TeamCreate,
    TeamInviteRequest,
    TeamMemberOut,
    TeamOut,
    TeamRoleUpdate,
)
from app.services import email

router = APIRouter(prefix="/api/team", tags=["team"])
settings = get_settings()


def _serialize_team(db: Session, team: Team) -> TeamOut:
    members_out = []
    for m in team.memberships:
        doc_count = db.query(Document).filter(Document.owner_id == m.user_id).count()
        members_out.append(
            TeamMemberOut(
                user_id=m.user_id,
                full_name=m.user.full_name,
                email=m.user.email,
                role=m.role,
                document_count=doc_count,
                joined_at=m.joined_at,
                last_seen_at=m.user.last_seen_at,
            )
        )
    members_out.sort(key=lambda m: (m.role != "owner", m.joined_at))

    pending = (
        db.query(TeamInvitation)
        .filter(TeamInvitation.team_id == team.id, TeamInvitation.accepted_at.is_(None))
        .order_by(TeamInvitation.created_at.desc())
        .all()
    )
    pending_out = [
        PendingInvitationOut(id=inv.id, email=inv.email, role=inv.role, created_at=inv.created_at)
        for inv in pending
    ]

    return TeamOut(
        id=team.id,
        name=team.name,
        owner_id=team.owner_id,
        created_at=team.created_at,
        members=members_out,
        pending_invitations=pending_out,
    )


def _get_my_membership(db: Session, user: User) -> TeamMembership | None:
    return db.query(TeamMembership).filter(TeamMembership.user_id == user.id).first()


@router.get("", response_model=TeamOut | None)
def get_my_team(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = _get_my_membership(db, current_user)
    if membership is None:
        return None
    team = db.query(Team).filter(Team.id == membership.team_id).first()
    return _serialize_team(db, team)


@router.post("", response_model=TeamOut, status_code=status.HTTP_201_CREATED)
def create_team(
    payload: TeamCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if _get_my_membership(db, current_user) is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You're already part of a team. Leave it before creating a new one.",
        )

    team = Team(name=payload.name, owner_id=current_user.id)
    db.add(team)
    db.flush()

    db.add(TeamMembership(team_id=team.id, user_id=current_user.id, role="owner"))
    db.commit()
    db.refresh(team)
    return _serialize_team(db, team)


@router.post("/invite", response_model=InviteSentOut)
def invite_member(
    payload: TeamInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Envoie une VRAIE invitation par email via SMTP, avec un lien unique
    a usage unique. Fonctionne que la personne ait deja un compte ou pas —
    elle n'a besoin de s'inscrire (avec ce meme email) qu'au moment
    d'accepter, pas avant."""
    if payload.role not in {"editor", "viewer"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="role must be 'editor' or 'viewer'"
        )

    membership = _get_my_membership(db, current_user)
    if membership is None or membership.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team owner can invite members")

    if not email.is_configured():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Email invitations require SMTP to be configured. Set SMTP_HOST and "
                "SMTP_FROM_EMAIL (and SMTP_USERNAME/SMTP_PASSWORD if your provider needs "
                "them) in the backend .env."
            ),
        )

    existing_user = db.query(User).filter(User.email == payload.email).first()
    if existing_user is not None and _get_my_membership(db, existing_user) is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This person is already on a team")

    team = db.query(Team).filter(Team.id == membership.team_id).first()

    # Une invitation deja en attente pour cet email sur cette equipe: on la
    # remplace (nouveau token) plutot que d'en empiler une deuxieme.
    existing_invite = (
        db.query(TeamInvitation)
        .filter(
            TeamInvitation.team_id == team.id,
            TeamInvitation.email == payload.email,
            TeamInvitation.accepted_at.is_(None),
        )
        .first()
    )
    if existing_invite is not None:
        db.delete(existing_invite)
        db.flush()

    token = secrets.token_urlsafe(24)
    invitation = TeamInvitation(
        team_id=team.id, email=payload.email, role=payload.role, token=token, invited_by_id=current_user.id
    )
    db.add(invitation)

    accept_url = f"{settings.frontend_url}/team/join?token={token}"
    try:
        email.send_team_invite_email(
            to_email=payload.email,
            team_name=team.name,
            inviter_name=current_user.full_name,
            role=payload.role,
            accept_url=accept_url,
        )
    except email.EmailError as e:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(e))

    db.commit()
    return InviteSentOut(email=payload.email, role=payload.role, team_name=team.name)


@router.delete("/invitations/{invitation_id}", response_model=TeamOut)
def cancel_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Annule une invitation en attente (pas encore acceptee). Reserve au
    owner de l'equipe — meme permission que pour en envoyer une."""
    membership = _get_my_membership(db, current_user)
    if membership is None or membership.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team owner can cancel invitations")

    invitation = (
        db.query(TeamInvitation)
        .filter(TeamInvitation.id == invitation_id, TeamInvitation.team_id == membership.team_id)
        .first()
    )
    if invitation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")
    if invitation.accepted_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This invitation was already accepted")

    db.delete(invitation)
    db.commit()

    team = db.query(Team).filter(Team.id == membership.team_id).first()
    return _serialize_team(db, team)


@router.get("/invitations/{token}", response_model=InvitationPreviewOut)
def preview_invitation(token: str, db: Session = Depends(get_db)):
    """Route publique (pas d'auth): permet d'afficher a qui l'invitation
    s'adresse avant que la personne se connecte/s'inscrive."""
    invitation = db.query(TeamInvitation).filter(TeamInvitation.token == token).first()
    if invitation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")

    team = db.query(Team).filter(Team.id == invitation.team_id).first()
    inviter = db.query(User).filter(User.id == invitation.invited_by_id).first()

    return InvitationPreviewOut(
        team_name=team.name if team else "Unknown team",
        inviter_name=inviter.full_name if inviter else "Someone",
        role=invitation.role,
        email=invitation.email,
        already_accepted=invitation.accepted_at is not None,
    )


@router.post("/invitations/{token}/accept", response_model=TeamOut)
def accept_invitation(
    token: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invitation = db.query(TeamInvitation).filter(TeamInvitation.token == token).first()
    if invitation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found")

    if invitation.accepted_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This invitation was already accepted")

    if invitation.email.lower() != current_user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This invitation was sent to {invitation.email}. Log in with that email to accept it.",
        )

    if _get_my_membership(db, current_user) is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You're already part of a team. Leave it before accepting a new invitation.",
        )

    db.add(TeamMembership(team_id=invitation.team_id, user_id=current_user.id, role=invitation.role))
    invitation.accepted_at = datetime.now(timezone.utc)
    db.commit()

    team = db.query(Team).filter(Team.id == invitation.team_id).first()
    return _serialize_team(db, team)


@router.patch("/members/{user_id}", response_model=TeamOut)
def update_member_role(
    user_id: int,
    payload: TeamRoleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.role not in {"editor", "viewer"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="role must be 'editor' or 'viewer'"
        )

    my_membership = _get_my_membership(db, current_user)
    if my_membership is None or my_membership.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team owner can change roles")

    if user_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You can't change your own role")

    target = (
        db.query(TeamMembership)
        .filter(TeamMembership.team_id == my_membership.team_id, TeamMembership.user_id == user_id)
        .first()
    )
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    target.role = payload.role
    db.commit()

    team = db.query(Team).filter(Team.id == my_membership.team_id).first()
    return _serialize_team(db, team)


@router.delete("/members/{user_id}", response_model=TeamOut)
def remove_member(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_membership = _get_my_membership(db, current_user)
    if my_membership is None or my_membership.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team owner can remove members")

    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The owner can't remove themselves. Delete the team instead.",
        )

    target = (
        db.query(TeamMembership)
        .filter(TeamMembership.team_id == my_membership.team_id, TeamMembership.user_id == user_id)
        .first()
    )
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")

    db.delete(target)
    db.commit()

    team = db.query(Team).filter(Team.id == my_membership.team_id).first()
    return _serialize_team(db, team)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete_team(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_membership = _get_my_membership(db, current_user)
    if my_membership is None or my_membership.role != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the team owner can delete the team")

    team = db.query(Team).filter(Team.id == my_membership.team_id).first()
    if team is not None:
        db.delete(team)
        db.commit()


@router.post("/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_team(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    my_membership = _get_my_membership(db, current_user)
    if my_membership is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="You're not part of a team")
    if my_membership.role == "owner":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The owner can't leave. Delete the team, or transfer ownership first.",
        )

    db.delete(my_membership)
    db.commit()
